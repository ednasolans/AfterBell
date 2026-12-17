-- #258 and #259: the photo of an activity, the photo bucket and the functions
-- that return it, also the lists of enrolment requests. Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/activity_photos.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Two providers and one family
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ac000000-0000-0000-0000-00000000000a', 'photo-club-a@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('ac000000-0000-0000-0000-00000000000b', 'photo-club-b@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('ac000000-0000-0000-0000-00000000000c', 'photo-family@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country)
VALUES ('ad000000-0000-0000-0000-00000000000a', 'ac000000-0000-0000-0000-00000000000a',
        'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');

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

-- Number of rows a statement changes: a DELETE that RLS filters out changes
-- 0 rows and does not fail
CREATE FUNCTION pg_temp.rows_changed(p_sql text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
    EXECUTE p_sql;
    GET DIAGNOSTICS n = ROW_COUNT;
    RETURN n::text;
END;
$$;

-- The activity of the tests, as the app sends it
CREATE FUNCTION pg_temp.form(p_changes jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE sql AS $$
    SELECT '{"title":"Photo workshop","category":"art","is_tutor":false,
             "type":"whole_year","target_age_ranges":["7-9"],
             "schedule":[{"day":"monday","startTime":"17:00","endTime":"18:00"}],
             "price":20,"price_period":"per_month","max_participants":10,
             "address_id":"ad000000-0000-0000-0000-00000000000a"}'::jsonb || p_changes;
$$;

-- The photo saved in the activity of the tests
CREATE FUNCTION pg_temp.saved_photo()
RETURNS text LANGUAGE sql AS $$
    SELECT photo_path FROM public.activities WHERE title = 'Photo workshop';
$$;

GRANT EXECUTE ON FUNCTION pg_temp.expect(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.check(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.rows_changed(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.form(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION pg_temp.saved_photo() TO authenticated;

-- ----------------------------------------------------------------- saving the photo
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('a provider creates an activity with a photo of its folder',
    $q$SELECT public.save_activity_with_languages(pg_temp.form(
         '{"photo_path":"ac000000-0000-0000-0000-00000000000a/photo-1.jpg"}'), '[]')$q$);
SELECT pg_temp.check('the photo is saved',
    pg_temp.saved_photo(), 'ac000000-0000-0000-0000-00000000000a/photo-1.jpg');

SELECT set_config('test.activity_id',
    (SELECT id::text FROM public.activities WHERE title = 'Photo workshop'), true) AS ignored \gset

SELECT pg_temp.expect('an update without photo_path (older app) keeps the photo',
    $q$SELECT public.save_activity_with_languages(pg_temp.form(), '[]',
         current_setting('test.activity_id')::uuid)$q$);
SELECT pg_temp.check('the photo is still there',
    pg_temp.saved_photo(), 'ac000000-0000-0000-0000-00000000000a/photo-1.jpg');

SELECT pg_temp.expect('the provider changes the photo',
    $q$SELECT public.save_activity_with_languages(pg_temp.form(
         '{"photo_path":"ac000000-0000-0000-0000-00000000000a/photo-2.webp"}'), '[]',
         current_setting('test.activity_id')::uuid)$q$);
SELECT pg_temp.check('the new photo is saved',
    pg_temp.saved_photo(), 'ac000000-0000-0000-0000-00000000000a/photo-2.webp');

SELECT pg_temp.expect('the provider removes the photo',
    $q$SELECT public.save_activity_with_languages(pg_temp.form('{"photo_path":null}'), '[]',
         current_setting('test.activity_id')::uuid)$q$);
SELECT pg_temp.check('the activity has no photo', pg_temp.saved_photo(), NULL);

SELECT pg_temp.expect('a photo of the folder of another provider is rejected',
    $q$SELECT public.save_activity_with_languages(pg_temp.form(
         '{"photo_path":"ac000000-0000-0000-0000-00000000000b/photo-1.jpg"}'), '[]',
         current_setting('test.activity_id')::uuid)$q$,
    'new row for relation "activities" violates check constraint "activities_photo_path_valid"');
SELECT pg_temp.expect('a file that is not an image is rejected',
    $q$SELECT public.save_activity_with_languages(pg_temp.form(
         '{"photo_path":"ac000000-0000-0000-0000-00000000000a/photo-1.gif"}'), '[]',
         current_setting('test.activity_id')::uuid)$q$,
    'new row for relation "activities" violates check constraint "activities_photo_path_valid"');
SELECT pg_temp.expect('a path in a subfolder is rejected',
    $q$SELECT public.save_activity_with_languages(pg_temp.form(
         '{"photo_path":"ac000000-0000-0000-0000-00000000000a/x/photo-1.jpg"}'), '[]',
         current_setting('test.activity_id')::uuid)$q$,
    'new row for relation "activities" violates check constraint "activities_photo_path_valid"');

-- ----------------------------------------------------------------- the photo bucket
RESET ROLE;
SELECT pg_temp.check('the bucket is public, limited to 5 MB and to three image types',
    (SELECT public::text || ':' || file_size_limit || ':' || array_to_string(allowed_mime_types, ',')
     FROM storage.buckets WHERE id = 'activity-photos'),
    'true:5242880:image/jpeg,image/png,image/webp');

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a provider uploads a photo to its own folder',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('activity-photos', 'ac000000-0000-0000-0000-00000000000a/photo-1.jpg')$q$);
SELECT pg_temp.expect('a provider cannot upload to the folder of another provider',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('activity-photos', 'ac000000-0000-0000-0000-00000000000b/photo-1.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000c'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a family cannot upload activity photos, not even to its own folder',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('activity-photos', 'ac000000-0000-0000-0000-00000000000c/photo-1.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('anonymous users cannot upload photos',
    $q$INSERT INTO storage.objects (bucket_id, name)
       VALUES ('activity-photos', 'ac000000-0000-0000-0000-00000000000a/photo-2.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000b'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('another provider cannot list the photo',
    (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'activity-photos'), '0');
-- The Storage API allows direct deletes only after this setting
SELECT set_config('storage.allow_delete_query', 'true', true) AS ignored \gset
SELECT pg_temp.check('another provider cannot delete the photo',
    pg_temp.rows_changed($q$DELETE FROM storage.objects WHERE bucket_id = 'activity-photos'$q$), '0');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the provider lists its own photo',
    (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'activity-photos'), '1');
SELECT pg_temp.check('the provider deletes its own photo',
    pg_temp.rows_changed($q$DELETE FROM storage.objects WHERE bucket_id = 'activity-photos'$q$), '1');

-- ----------------------------------------------------------------- the map and the favourites
RESET ROLE;
SELECT pg_temp.check('the map returns the photo of each activity',
    (SELECT position('photo_path text' IN pg_get_function_result(
        'public.activities_in_bbox(double precision, double precision, double precision, double precision, text, text[], text[], text, text, integer, integer, numeric, numeric, text, integer)'::regprocedure)) > 0)::text,
    'true');
SELECT pg_temp.check('the favourites return the photo of each activity',
    (SELECT position('photo_path text' IN pg_get_function_result(
        'public.my_favourites(uuid, integer, integer)'::regprocedure)) > 0)::text,
    'true');
SELECT pg_temp.check('logged-in users can still use the map and the favourites',
    (has_function_privilege('authenticated',
        'public.activities_in_bbox(double precision, double precision, double precision, double precision, text, text[], text[], text, text, integer, integer, numeric, numeric, text, integer)', 'EXECUTE')
     AND has_function_privilege('authenticated', 'public.my_favourites(uuid, integer, integer)', 'EXECUTE'))::text,
    'true');
SELECT pg_temp.check('anonymous users still cannot use them',
    (has_function_privilege('anon',
        'public.activities_in_bbox(double precision, double precision, double precision, double precision, text, text[], text[], text, text, integer, integer, numeric, numeric, text, integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.my_favourites(uuid, integer, integer)', 'EXECUTE'))::text,
    'false');

-- ----------------------------------------------------------------- the enrolment requests (#259)
RESET ROLE;
UPDATE public.activities SET photo_path = 'ac000000-0000-0000-0000-00000000000a/photo-1.jpg'
WHERE title = 'Photo workshop';
INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT 'ae000000-0000-0000-0000-00000000000c', m.family_group_id, 'Pol', '2016-09-04'
FROM public.family_group_members m WHERE m.account_id = 'ac000000-0000-0000-0000-00000000000c';
INSERT INTO public.enrolment_requests (activity_id, customer_id, family_profile_id)
SELECT id, 'ac000000-0000-0000-0000-00000000000c', 'ae000000-0000-0000-0000-00000000000c'
FROM public.activities WHERE title = 'Photo workshop';

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000c'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the family sees the category and the photo in its requests',
    (SELECT activity_category || ' ' || activity_photo_path FROM public.my_enrolment_requests()),
    'art ac000000-0000-0000-0000-00000000000a/photo-1.jpg');

RESET ROLE;
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the provider sees the category and the photo in the requests it received',
    (SELECT activity_category || ' ' || activity_photo_path FROM public.provider_enrolment_requests()),
    'art ac000000-0000-0000-0000-00000000000a/photo-1.jpg');

RESET ROLE;
UPDATE public.activities SET photo_path = NULL WHERE title = 'Photo workshop';
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000c'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('a request of an activity without a photo has only the category',
    (SELECT activity_category || ' ' || coalesce(activity_photo_path, 'no photo')
     FROM public.my_enrolment_requests()),
    'art no photo');

RESET ROLE;
SELECT pg_temp.check('logged-in users can still read their requests',
    (has_function_privilege('authenticated', 'public.my_enrolment_requests(integer, integer)', 'EXECUTE')
     AND has_function_privilege('authenticated', 'public.provider_enrolment_requests(uuid, text, integer, integer)', 'EXECUTE'))::text,
    'true');
SELECT pg_temp.check('anonymous users still cannot read requests',
    (has_function_privilege('anon', 'public.my_enrolment_requests(integer, integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.provider_enrolment_requests(uuid, text, integer, integer)', 'EXECUTE'))::text,
    'false');

ROLLBACK;
