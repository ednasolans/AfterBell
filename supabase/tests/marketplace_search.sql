-- #184: search of the marketplace items (search_marketplace_items).
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/marketplace_search.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Two families that sell
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ac000000-0000-0000-0000-00000000000a', 'search-seller-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ac000000-0000-0000-0000-00000000000b', 'search-seller-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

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

-- The titles the search finds with these arguments, in order and separated by
-- commas ('' when it finds nothing)
CREATE FUNCTION pg_temp.found(p_args text DEFAULT '')
RETURNS text LANGUAGE plpgsql AS $$
DECLARE result text;
BEGIN
    EXECUTE format(
        'SELECT coalesce(string_agg(title, '','' ORDER BY ordinality), '''')
         FROM public.search_marketplace_items(%s) WITH ORDINALITY', p_args)
    INTO result;
    RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION pg_temp.expect(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.check(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.found(text) TO authenticated;

-- Items inserted as the owner of the table, so the seller, the status and the
-- date can be chosen
INSERT INTO public.marketplace_items
    (seller_id, title, description, price, category, type, clothing_size, shoe_size, photos, status, created_at)
VALUES
    ('ac000000-0000-0000-0000-00000000000a', 'Camiseta del Barça', 'Talla 8 años', 12, 'football', 'clothing', '8y', NULL,
     '{ac000000-0000-0000-0000-00000000000a/p1.jpg}', 'published', now() - interval '4 days'),
    ('ac000000-0000-0000-0000-00000000000a', 'Botas de fútbol', NULL, 20, 'football', 'footwear', NULL, 38,
     '{ac000000-0000-0000-0000-00000000000a/p2.jpg}', 'published', now() - interval '3 days'),
    ('ac000000-0000-0000-0000-00000000000b', 'Gafas de natación', 'Casi nuevas', 5, 'swimming', 'accessories', NULL, NULL,
     '{ac000000-0000-0000-0000-00000000000b/p3.jpg}', 'published', now() - interval '2 days'),
    ('ac000000-0000-0000-0000-00000000000b', 'Guitarra', 'Ideal para empezar, 100% madera', 60.50, 'music', 'instrument', NULL, NULL,
     '{ac000000-0000-0000-0000-00000000000b/p4.jpg}', 'published', now() - interval '1 day'),
    ('ac000000-0000-0000-0000-00000000000b', 'Camiseta vendida', NULL, 100, 'football', 'clothing', '8y', NULL,
     '{ac000000-0000-0000-0000-00000000000b/p5.jpg}', 'sold', now());

-- ----------------------------------------------------------------- no filters
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('no filters: every published item, newest first, without the sold one',
    pg_temp.found(), 'Guitarra,Gafas de natación,Botas de fútbol,Camiseta del Barça');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000b'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the seller does not find its own sold item either',
    pg_temp.found(), 'Guitarra,Gafas de natación,Botas de fútbol,Camiseta del Barça');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

-- ----------------------------------------------------------------- sport
SELECT pg_temp.check('one sport',
    pg_temp.found($$p_categories => '{football}'$$), 'Botas de fútbol,Camiseta del Barça');
SELECT pg_temp.check('several sports',
    pg_temp.found($$p_categories => '{football,swimming}'$$), 'Gafas de natación,Botas de fútbol,Camiseta del Barça');
SELECT pg_temp.check('an empty list of sports is no filter',
    pg_temp.found($$p_categories => '{}'$$), 'Guitarra,Gafas de natación,Botas de fútbol,Camiseta del Barça');

-- ----------------------------------------------------------------- type and sizes
SELECT pg_temp.check('sport and type are combined',
    pg_temp.found($$p_categories => '{football}', p_type => 'clothing'$$), 'Camiseta del Barça');
SELECT pg_temp.check('type and clothing size',
    pg_temp.found($$p_type => 'clothing', p_clothing_size => '8y'$$), 'Camiseta del Barça');
SELECT pg_temp.check('a clothing size nobody sells finds nothing',
    pg_temp.found($$p_type => 'clothing', p_clothing_size => '10y'$$), '');
SELECT pg_temp.check('type and shoe size',
    pg_temp.found($$p_type => 'footwear', p_shoe_size => 38$$), 'Botas de fútbol');
SELECT pg_temp.check('a shoe size nobody sells finds nothing',
    pg_temp.found($$p_type => 'footwear', p_shoe_size => 39$$), '');

-- ----------------------------------------------------------------- text
SELECT pg_temp.check('text in the title',
    pg_temp.found($$p_query => 'camiseta'$$), 'Camiseta del Barça');
SELECT pg_temp.check('the text ignores case',
    pg_temp.found($$p_query => 'CAMISETA'$$), 'Camiseta del Barça');
SELECT pg_temp.check('the text ignores accents',
    pg_temp.found($$p_query => 'natacion'$$), 'Gafas de natación');
SELECT pg_temp.check('text in the description',
    pg_temp.found($$p_query => 'nuevas'$$), 'Gafas de natación');
SELECT pg_temp.check('every word must appear, in any order',
    pg_temp.found($$p_query => 'camiseta barca'$$), 'Camiseta del Barça');
SELECT pg_temp.check('words that never appear together find nothing',
    pg_temp.found($$p_query => 'camiseta guitarra'$$), '');
SELECT pg_temp.check('text and sport are combined',
    pg_temp.found($$p_query => 'camiseta', p_categories => '{swimming}'$$), '');
SELECT pg_temp.check('a % typed by the user is plain text',
    pg_temp.found($$p_query => '100%'$$), 'Guitarra');
SELECT pg_temp.check('%% does not match everything',
    pg_temp.found($$p_query => '%%'$$), '');
SELECT pg_temp.check('a blank text is no filter',
    pg_temp.found($$p_query => '   '$$), 'Guitarra,Gafas de natación,Botas de fútbol,Camiseta del Barça');

-- ----------------------------------------------------------------- price
SELECT pg_temp.check('the minimum price is included',
    pg_temp.found($$p_price_min => 12$$), 'Guitarra,Botas de fútbol,Camiseta del Barça');
SELECT pg_temp.check('the maximum price is included',
    pg_temp.found($$p_price_max => 12$$), 'Gafas de natación,Camiseta del Barça');
SELECT pg_temp.check('minimum and maximum price',
    pg_temp.found($$p_price_min => 12, p_price_max => 20$$), 'Botas de fútbol,Camiseta del Barça');
SELECT pg_temp.check('a decimal price is above a whole maximum',
    pg_temp.found($$p_price_max => 60$$), 'Gafas de natación,Botas de fútbol,Camiseta del Barça');
SELECT pg_temp.check('price and sport are combined',
    pg_temp.found($$p_categories => '{football}', p_price_max => 15$$), 'Camiseta del Barça');
SELECT pg_temp.check('the max price is the highest published price, rounded up',
    (SELECT public.marketplace_max_price()::text), '61');

-- ----------------------------------------------------------------- limit
SELECT pg_temp.check('the limit keeps the newest item',
    pg_temp.found($$p_limit => 1$$), 'Guitarra');

-- ----------------------------------------------------------------- invalid values
SELECT pg_temp.expect('one character is too short',
    $q$SELECT * FROM public.search_marketplace_items(p_query => 'a')$q$, 'search_query_too_short');
SELECT pg_temp.expect('101 characters are too long',
    $q$SELECT * FROM public.search_marketplace_items(p_query => repeat('a', 101))$q$, 'search_query_too_long');
SELECT pg_temp.expect('100 characters are accepted',
    $q$SELECT * FROM public.search_marketplace_items(p_query => repeat('a', 100))$q$);
SELECT pg_temp.expect('an unknown sport is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_categories => '{chess}')$q$, 'search_unknown_category');
SELECT pg_temp.expect('an unknown type is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_type => 'toys')$q$, 'search_unknown_item_type');
SELECT pg_temp.expect('an unknown clothing size is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_clothing_size => 'xxxl')$q$, 'search_unknown_clothing_size');
SELECT pg_temp.expect('a shoe size of 15 is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_shoe_size => 15)$q$, 'search_invalid_shoe_size');
SELECT pg_temp.expect('a shoe size of 16 is accepted',
    $q$SELECT * FROM public.search_marketplace_items(p_shoe_size => 16)$q$);
SELECT pg_temp.expect('a shoe size of 48 is accepted',
    $q$SELECT * FROM public.search_marketplace_items(p_shoe_size => 48)$q$);
SELECT pg_temp.expect('a shoe size of 49 is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_shoe_size => 49)$q$, 'search_invalid_shoe_size');

SELECT pg_temp.expect('a negative minimum price is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_price_min => -1)$q$, 'search_negative_price');
SELECT pg_temp.expect('a negative maximum price is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_price_max => -1)$q$, 'search_negative_price');
SELECT pg_temp.expect('a minimum price above the maximum is rejected',
    $q$SELECT * FROM public.search_marketplace_items(p_price_min => 30, p_price_max => 20)$q$, 'search_invalid_price_range');
SELECT pg_temp.expect('equal minimum and maximum prices are accepted',
    $q$SELECT * FROM public.search_marketplace_items(p_price_min => 20, p_price_max => 20)$q$);

-- ----------------------------------------------------------------- anonymous users
RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('anonymous users cannot search',
    $q$SELECT * FROM public.search_marketplace_items()$q$,
    'permission denied for function search_marketplace_items');
SELECT pg_temp.expect('anonymous users cannot read the max price',
    $q$SELECT public.marketplace_max_price()$q$,
    'permission denied for function marketplace_max_price');

-- ----------------------------------------------------------------- nothing published
RESET ROLE;
UPDATE public.marketplace_items SET status = 'sold';
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('there is no max price when nothing is published',
    (SELECT public.marketplace_max_price()::text), NULL);

ROLLBACK;
