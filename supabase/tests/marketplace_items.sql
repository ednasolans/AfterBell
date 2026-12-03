-- #182: marketplace items, their permissions and the photo bucket.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/marketplace_items.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Two families that sell and one shop that cannot
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ab000000-0000-0000-0000-00000000000a', 'market-seller-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ab000000-0000-0000-0000-00000000000b', 'market-seller-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ab000000-0000-0000-0000-00000000000c', 'market-shop@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated');

-- Runs a statement and prints "ok" if it fails with the expected message,
-- or if it succeeds when no message is expected
CREATE FUNCTION pg_temp.expect(p_name text, p_sql text, p_message text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
    EXECUTE p_sql;
    IF p_message IS NULL THEN RETURN 'ok   ' || p_name; END IF;
    RETURN 'FAIL ' || p_name || ': no error';
EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = p_message THEN RETURN 'ok   ' || p_name; END IF;
    RETURN 'FAIL ' || p_name || ': ' || SQLERRM;
END;
$$;

-- Compares a value read with a query
CREATE FUNCTION pg_temp.check(p_name text, p_actual text, p_expected text)
RETURNS text LANGUAGE sql AS $$
    SELECT CASE WHEN p_actual IS NOT DISTINCT FROM p_expected THEN 'ok   ' || p_name
                ELSE 'FAIL ' || p_name || ': got ' || coalesce(p_actual, 'NULL') END;
$$;

CREATE FUNCTION pg_temp.login(p_user text)
RETURNS void LANGUAGE sql AS $$
    SELECT set_config('request.jwt.claims',
        json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- Number of rows a statement changes: an UPDATE or DELETE that RLS filters
-- out changes 0 rows and does not fail
CREATE FUNCTION pg_temp.rows_changed(p_sql text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
    EXECUTE p_sql;
    GET DIAGNOSTICS n = ROW_COUNT;
    RETURN n::text;
END;
$$;

-- Inserts a valid clothing item of the caller with the given changes applied
-- to the base row, so each test breaks one rule only
CREATE FUNCTION pg_temp.expect_item(p_name text, p_changes jsonb, p_message text DEFAULT NULL)
RETURNS text LANGUAGE sql AS $$
    SELECT pg_temp.expect(p_name,
        format($q$INSERT INTO public.marketplace_items
                    (title, description, price, category, type, clothing_size, shoe_size, photos)
                  SELECT r.title, r.description, r.price, r.category, r.type,
                         r.clothing_size, r.shoe_size, r.photos
                  FROM jsonb_populate_record(NULL::public.marketplace_items, %L::jsonb) AS r$q$,
               '{"description":"Worn twice","price":12.5,"category":"football",
                 "type":"clothing","clothing_size":"10y","shoe_size":null,
                 "photos":["ab000000-0000-0000-0000-00000000000a/photo-1.jpg"]}'::jsonb
               || jsonb_build_object('title', 'Test ' || p_name) || p_changes),
        p_message);
$$;

GRANT EXECUTE ON FUNCTION pg_temp.expect(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.check(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.rows_changed(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.expect_item(text, jsonb, text) TO authenticated;

-- ----------------------------------------------------------------- creating
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect_item('a family publishes a clothing item', '{"title":"Football shirt"}');
SELECT pg_temp.check('the item is published and belongs to the seller',
    (SELECT status || ':' || (seller_id = 'ab000000-0000-0000-0000-00000000000a')::text
     FROM public.marketplace_items WHERE title = 'Football shirt'),
    'published:true');

SELECT pg_temp.expect_item('a blank title is rejected', '{"title":"  "}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_title_check"');
SELECT pg_temp.expect_item('a title of 80 characters is accepted', jsonb_build_object('title', repeat('a', 80)));
SELECT pg_temp.expect_item('a title of 81 characters is rejected', jsonb_build_object('title', repeat('a', 81)),
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_title_check"');

SELECT pg_temp.expect_item('an empty description is rejected', '{"description":""}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_description_check"');
SELECT pg_temp.expect_item('no description is accepted', '{"description":null}');
SELECT pg_temp.expect_item('a description of 1000 characters is accepted', jsonb_build_object('description', repeat('a', 1000)));
SELECT pg_temp.expect_item('a description of 1001 characters is rejected', jsonb_build_object('description', repeat('a', 1001)),
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_description_check"');

SELECT pg_temp.expect_item('a negative price is rejected', '{"price":-0.01}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_price_check"');
SELECT pg_temp.expect_item('a free item (price 0) is accepted', '{"price":0}');

SELECT pg_temp.expect_item('an unknown category is rejected', '{"category":"chess"}',
    'insert or update on table "marketplace_items" violates foreign key constraint "marketplace_items_category_fkey"');
-- The size is cleared too, so only the type list is broken
SELECT pg_temp.expect_item('an unknown type is rejected', '{"type":"toys","clothing_size":null}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_type_check"');

-- ----------------------------------------------------------------- sizes
SELECT pg_temp.expect_item('clothing needs a clothing size', '{"clothing_size":null}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_size_matches_type"');
SELECT pg_temp.expect_item('clothing cannot have a shoe size', '{"shoe_size":40}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_size_matches_type"');
SELECT pg_temp.expect_item('a clothing size outside the list is rejected', '{"clothing_size":"xxxl"}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_clothing_size_check"');

SELECT pg_temp.expect_item('footwear needs a shoe size', '{"type":"footwear","clothing_size":null}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_size_matches_type"');
SELECT pg_temp.expect_item('footwear cannot have a clothing size', '{"type":"footwear","shoe_size":38}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_size_matches_type"');
SELECT pg_temp.expect_item('footwear with a shoe size is accepted', '{"type":"footwear","clothing_size":null,"shoe_size":38}');
SELECT pg_temp.expect_item('a shoe size of 15 is rejected', '{"type":"footwear","clothing_size":null,"shoe_size":15}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_shoe_size_check"');
SELECT pg_temp.expect_item('a shoe size of 16 is accepted', '{"type":"footwear","clothing_size":null,"shoe_size":16}');
SELECT pg_temp.expect_item('a shoe size of 48 is accepted', '{"type":"footwear","clothing_size":null,"shoe_size":48}');
SELECT pg_temp.expect_item('a shoe size of 49 is rejected', '{"type":"footwear","clothing_size":null,"shoe_size":49}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_shoe_size_check"');

SELECT pg_temp.expect_item('books cannot have a clothing size', '{"type":"books"}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_size_matches_type"');
SELECT pg_temp.expect_item('books without sizes are accepted', '{"type":"books","clothing_size":null}');

-- ----------------------------------------------------------------- photos
SELECT pg_temp.expect_item('an item needs at least one photo', '{"photos":[]}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_photos_are_valid"');
SELECT pg_temp.expect_item('five photos are accepted',
    '{"photos":["ab000000-0000-0000-0000-00000000000a/1.jpg","ab000000-0000-0000-0000-00000000000a/2.png",
                "ab000000-0000-0000-0000-00000000000a/3.webp","ab000000-0000-0000-0000-00000000000a/4.jpeg",
                "ab000000-0000-0000-0000-00000000000a/5.jpg"]}');
SELECT pg_temp.expect_item('six photos are rejected',
    '{"photos":["ab000000-0000-0000-0000-00000000000a/1.jpg","ab000000-0000-0000-0000-00000000000a/2.jpg",
                "ab000000-0000-0000-0000-00000000000a/3.jpg","ab000000-0000-0000-0000-00000000000a/4.jpg",
                "ab000000-0000-0000-0000-00000000000a/5.jpg","ab000000-0000-0000-0000-00000000000a/6.jpg"]}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_photos_are_valid"');
SELECT pg_temp.expect_item('a photo in the folder of another seller is rejected',
    '{"photos":["ab000000-0000-0000-0000-00000000000b/photo-1.jpg"]}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_photos_are_valid"');
SELECT pg_temp.expect_item('a photo that is not an image of the allowed types is rejected',
    '{"photos":["ab000000-0000-0000-0000-00000000000a/photo-1.gif"]}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_photos_are_valid"');
SELECT pg_temp.expect_item('a path with ../ is rejected',
    '{"photos":["ab000000-0000-0000-0000-00000000000a/../photo-1.jpg"]}',
    'new row for relation "marketplace_items" violates check constraint "marketplace_item_photos_are_valid"');

-- ----------------------------------------------------------------- permissions of the columns
SELECT pg_temp.expect('the seller id cannot be sent',
    $q$INSERT INTO public.marketplace_items (seller_id, title, price, category, type, photos)
       VALUES ('ab000000-0000-0000-0000-00000000000a', 'Ball', 5, 'football', 'equipment',
               '{ab000000-0000-0000-0000-00000000000a/ball.jpg}')$q$,
    'permission denied for table marketplace_items');
SELECT pg_temp.expect('the status cannot be set on insert',
    $q$INSERT INTO public.marketplace_items (status, title, price, category, type, photos)
       VALUES ('sold', 'Ball', 5, 'football', 'equipment',
               '{ab000000-0000-0000-0000-00000000000a/ball.jpg}')$q$,
    'permission denied for table marketplace_items');
SELECT pg_temp.expect('the seller id cannot be changed',
    $q$UPDATE public.marketplace_items SET seller_id = 'ab000000-0000-0000-0000-00000000000b'
       WHERE title = 'Football shirt'$q$,
    'permission denied for table marketplace_items');
SELECT pg_temp.expect('the creation date cannot be changed',
    $q$UPDATE public.marketplace_items SET created_at = now() WHERE title = 'Football shirt'$q$,
    'permission denied for table marketplace_items');
SELECT pg_temp.expect('a status outside the list is rejected',
    $q$UPDATE public.marketplace_items SET status = 'reserved' WHERE title = 'Football shirt'$q$,
    'new row for relation "marketplace_items" violates check constraint "marketplace_items_status_check"');

-- ----------------------------------------------------------------- the shop and anonymous users
RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000c'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a provider cannot sell',
    $q$INSERT INTO public.marketplace_items (title, price, category, type, photos)
       VALUES ('Ball', 5, 'football', 'equipment', '{ab000000-0000-0000-0000-00000000000c/ball.jpg}')$q$,
    'new row violates row-level security policy for table "marketplace_items"');
SELECT pg_temp.check('a provider reads the published items',
    (SELECT (count(*) > 0)::text FROM public.marketplace_items WHERE title = 'Football shirt'), 'true');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('anonymous users cannot read items',
    $q$SELECT count(*) FROM public.marketplace_items$q$,
    'permission denied for table marketplace_items');

-- ----------------------------------------------------------------- reading, selling, deleting
RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000b'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('another family reads a published item',
    (SELECT count(*)::text FROM public.marketplace_items WHERE title = 'Football shirt'), '1');
SELECT pg_temp.check('another family cannot change the item',
    pg_temp.rows_changed($q$UPDATE public.marketplace_items SET title = 'Hacked' WHERE title = 'Football shirt'$q$), '0');
SELECT pg_temp.check('another family cannot delete the item',
    pg_temp.rows_changed($q$DELETE FROM public.marketplace_items WHERE title = 'Football shirt'$q$), '0');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the seller marks the item as sold',
    pg_temp.rows_changed($q$UPDATE public.marketplace_items SET status = 'sold' WHERE title = 'Football shirt'$q$), '1');
SELECT pg_temp.check('the seller still sees its sold item',
    (SELECT count(*)::text FROM public.marketplace_items WHERE title = 'Football shirt'), '1');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000b'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('a sold item is hidden from other families',
    (SELECT count(*)::text FROM public.marketplace_items WHERE title = 'Football shirt'), '0');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the seller publishes the item again',
    pg_temp.rows_changed($q$UPDATE public.marketplace_items SET status = 'published' WHERE title = 'Football shirt'$q$), '1');
SELECT pg_temp.check('the seller deletes its item',
    pg_temp.rows_changed($q$DELETE FROM public.marketplace_items WHERE title = 'Football shirt'$q$), '1');

-- ----------------------------------------------------------------- the photo bucket
RESET ROLE;
SELECT pg_temp.check('the bucket is public, limited to 5 MB and to three image types',
    (SELECT public::text || ':' || file_size_limit || ':' || array_to_string(allowed_mime_types, ',')
     FROM storage.buckets WHERE id = 'marketplace-photos'),
    'true:5242880:image/jpeg,image/png,image/webp');

DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a seller uploads a photo to its own folder',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('marketplace-photos', 'ab000000-0000-0000-0000-00000000000a/photo-1.jpg')$q$);
SELECT pg_temp.expect('a seller cannot upload to the folder of another seller',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('marketplace-photos', 'ab000000-0000-0000-0000-00000000000b/photo-1.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000c'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a provider cannot upload photos, not even to its own folder',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('marketplace-photos', 'ab000000-0000-0000-0000-00000000000c/photo-1.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('anonymous users cannot upload photos',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('marketplace-photos', 'ab000000-0000-0000-0000-00000000000a/photo-2.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000b'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('another seller cannot list the photo',
    (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'marketplace-photos'), '0');
-- The Storage API allows direct deletes only after this setting
SELECT set_config('storage.allow_delete_query', 'true', true) AS ignored \gset
SELECT pg_temp.check('another seller cannot delete the photo',
    pg_temp.rows_changed($q$DELETE FROM storage.objects WHERE bucket_id = 'marketplace-photos'$q$), '0');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the seller lists its own photo',
    (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'marketplace-photos'), '1');
SELECT pg_temp.check('the seller deletes its own photo',
    pg_temp.rows_changed($q$DELETE FROM storage.objects WHERE bucket_id = 'marketplace-photos'$q$), '1');

-- ----------------------------------------------------------------- deleting the account
DO $$ BEGIN PERFORM pg_temp.login('ab000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect_item('a seller publishes one more item', '{}');
RESET ROLE;
DELETE FROM public.accounts WHERE id = 'ab000000-0000-0000-0000-00000000000a';
SELECT pg_temp.check('deleting the account deletes its items',
    (SELECT count(*)::text FROM public.marketplace_items
     WHERE seller_id = 'ab000000-0000-0000-0000-00000000000a'), '0');

ROLLBACK;
