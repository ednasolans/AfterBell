-- #170: activities and events in the visible area of the map.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/map_bbox.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- The test only sees its own rows: other published activities (e.g. from the
-- seed) would change the results
ALTER TABLE public.activities DISABLE TRIGGER USER;
UPDATE public.activities SET status = 'draft' WHERE status = 'published';
ALTER TABLE public.activities ENABLE TRIGGER USER;

-- Club A has an approved profile; club B does not
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('cc000000-0000-0000-0000-00000000000a', 'map-club-a@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('cc000000-0000-0000-0000-00000000000b', 'map-club-b@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('cc000000-0000-0000-0000-0000000000f1', 'map-family@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.provider_profiles (provider_id, headline, description, model, status, approved_at, approved_headline, approved_description)
VALUES ('cc000000-0000-0000-0000-00000000000a', 'Club A', 'Sports club', 'test', 'approved', now(), 'Club A', 'Sports club');

-- Lleida and Tàrrega are inside the area of the test, Barcelona is outside,
-- and one address has no location
INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country, location)
SELECT v.id::uuid, v.provider::uuid, 'C/ Major', '1', v.postal_code, v.city, 'Lleida', 'Spain',
       CASE WHEN v.lng IS NULL THEN NULL
            ELSE extensions.ST_SetSRID(extensions.ST_MakePoint(v.lng, v.lat), 4326)::extensions.geography END
FROM (VALUES
    ('bc000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-00000000000a', '25001', 'Lleida', 0.62, 41.6176),
    ('bc000000-0000-0000-0000-000000000002', 'cc000000-0000-0000-0000-00000000000a', '25300', 'Tàrrega', 1.1394, 41.6468),
    ('bc000000-0000-0000-0000-000000000003', 'cc000000-0000-0000-0000-00000000000a', '08001', 'Barcelona', 2.1686, 41.3874),
    ('bc000000-0000-0000-0000-000000000004', 'cc000000-0000-0000-0000-00000000000a', '25002', 'Lleida', NULL, NULL),
    ('bc000000-0000-0000-0000-000000000005', 'cc000000-0000-0000-0000-00000000000b', '25001', 'Lleida', 0.63, 41.62)
) AS v(id, provider, postal_code, city, lng, lat);

INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email) VALUES
    ('cc000000-0000-0000-0000-00000000000a', 'Club A', 'sports_club', '{music}', 'bc000000-0000-0000-0000-000000000001', 'a@test.com'),
    ('cc000000-0000-0000-0000-00000000000b', 'Club B', 'sports_club', '{music}', 'bc000000-0000-0000-0000-000000000005', 'b@test.com');

-- Inserted without the triggers, so finished activities and drafts can be
-- created directly
ALTER TABLE public.activities DISABLE TRIGGER USER;
INSERT INTO public.activities (
    id, provider_id, address_id, title, category, type, start_date, end_date,
    target_age_ranges, schedule, price, price_period, max_participants, status
)
SELECT v.id::uuid, v.provider::uuid, v.address::uuid, v.title, v.category, v.type,
       v.start_date::date, v.end_date::date, '{7-9}',
       '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', v.price, v.period, 10, v.status
FROM (VALUES
    ('dc000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000001',
     'Piano', 'music', 'whole_year', NULL, NULL, 30, 'per_month', 'published'),
    ('dc000000-0000-0000-0000-000000000002', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000002',
     'Swimming camp', 'swimming', 'temporary', (current_date - 5)::text, (current_date + 30)::text, 50, 'per_week', 'published'),
    ('dc000000-0000-0000-0000-000000000003', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000001',
     'Concert', 'music', 'event', (current_date + 7)::text, (current_date + 7)::text, 15, 'per_day', 'published'),
    ('dc000000-0000-0000-0000-000000000004', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000001',
     'Finished camp', 'football', 'temporary', (current_date - 30)::text, (current_date - 1)::text, 40, 'per_week', 'published'),
    ('dc000000-0000-0000-0000-000000000005', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000001',
     'Past concert', 'music', 'event', (current_date - 1)::text, (current_date - 1)::text, 15, 'per_day', 'published'),
    ('dc000000-0000-0000-0000-000000000006', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000003',
     'Barcelona football', 'football', 'whole_year', NULL, NULL, 20, 'per_month', 'published'),
    ('dc000000-0000-0000-0000-000000000007', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000004',
     'No location', 'music', 'whole_year', NULL, NULL, 20, 'per_month', 'published'),
    ('dc000000-0000-0000-0000-000000000008', 'cc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-000000000001',
     'Draft', 'music', 'whole_year', NULL, NULL, 20, 'per_month', 'draft'),
    ('dc000000-0000-0000-0000-000000000009', 'cc000000-0000-0000-0000-00000000000b', 'bc000000-0000-0000-0000-000000000005',
     'Not approved', 'music', 'whole_year', NULL, NULL, 20, 'per_month', 'published')
) AS v(id, provider, address, title, category, type, start_date, end_date, price, period, status);
-- What the refresh_activity_search trigger fills in, for the text search
UPDATE public.activities
SET search_normalized = lower(extensions.unaccent(title || ' ' || coalesce(description, '')))
WHERE id::text LIKE 'dc000000-%';
ALTER TABLE public.activities ENABLE TRIGGER USER;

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

DO $$ BEGIN PERFORM pg_temp.login('cc000000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

-- ----------------------------------------------------------------- the area
-- Lleida area: longitude 0.5 to 1.2, latitude 41.5 to 41.7
SELECT pg_temp.check('only what is inside the area, published, approved, not finished and with a location',
    (SELECT string_agg(title, ', ' ORDER BY title) FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7)),
    'Concert, Piano, Swimming camp');
SELECT pg_temp.check('another area returns its own activities',
    (SELECT string_agg(title, ', ' ORDER BY title) FROM public.activities_in_bbox(2.0, 41.3, 2.3, 41.5)),
    'Barcelona football');
SELECT pg_temp.check('an area without activities returns nothing',
    (SELECT count(*)::text FROM public.activities_in_bbox(-1.0, 40.0, -0.5, 40.5)),
    '0');
SELECT pg_temp.check('an activity on the edge of the area is inside',
    (SELECT string_agg(title, ', ' ORDER BY title) FROM public.activities_in_bbox(0.62, 41.6, 0.7, 41.6176)),
    'Concert, Piano');
SELECT pg_temp.check('the position and the data of the marker are returned',
    (SELECT round(latitude::numeric, 4) || ',' || round(longitude::numeric, 4) || ' ' || type || ' '
            || category || ' ' || price || ' ' || price_period
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7) WHERE title = 'Piano'),
    '41.6176,0.6200 whole_year music 30.00 per_month');
SELECT pg_temp.check('events and temporary activities have their dates',
    (SELECT (start_date = current_date + 7)::text || ' ' || (end_date = current_date + 7)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7) WHERE title = 'Concert'),
    'true true');

-- ----------------------------------------------------------------- limit
SELECT pg_temp.check('with a limit, the ones in the middle of the area come first',
    (SELECT string_agg(title, ', ') FROM public.activities_in_bbox(1.0, 41.5, 1.3, 41.7, p_limit => 1)),
    'Swimming camp');
SELECT pg_temp.check('the total counts the ones left out by the limit',
    (SELECT count(*) || ' of ' || max(total_count) FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_limit => 2)),
    '2 of 3');

-- ----------------------------------------------------------------- filters
SELECT pg_temp.check('only events',
    (SELECT string_agg(title, ', ' ORDER BY title)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_types => '{event}')),
    'Concert');
SELECT pg_temp.check('only activities',
    (SELECT string_agg(title, ', ' ORDER BY title)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_types => '{whole_year,temporary}')),
    'Piano, Swimming camp');
SELECT pg_temp.check('the categories of the search',
    (SELECT string_agg(title, ', ' ORDER BY title)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_categories => '{music}')),
    'Concert, Piano');
SELECT pg_temp.check('the text of the search',
    (SELECT string_agg(title, ', ' ORDER BY title)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_query => 'swim')),
    'Swimming camp');
SELECT pg_temp.check('the price of the search',
    (SELECT string_agg(title, ', ' ORDER BY title)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_price_max => 40, p_price_period => 'per_month')),
    'Piano');
SELECT pg_temp.check('the city of the search',
    (SELECT string_agg(title, ', ' ORDER BY title)
     FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_city => 'tàrrega')),
    'Swimming camp');

-- ----------------------------------------------------------------- errors
SELECT pg_temp.expect('the corners must be in order',
    $q$SELECT * FROM public.activities_in_bbox(1.2, 41.5, 0.5, 41.7)$q$,
    'map_invalid_bounds');
SELECT pg_temp.expect('the coordinates must exist',
    $q$SELECT * FROM public.activities_in_bbox(0.5, 41.5, 1.2, 95)$q$,
    'map_invalid_bounds');
SELECT pg_temp.expect('an area is required',
    $q$SELECT * FROM public.activities_in_bbox(NULL, 41.5, 1.2, 41.7)$q$,
    'map_invalid_bounds');
SELECT pg_temp.expect('an unknown type is rejected',
    $q$SELECT * FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_types => '{camp}')$q$,
    'map_unknown_type');
SELECT pg_temp.expect('the rules of the search filters still apply',
    $q$SELECT * FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7, p_query => 'a')$q$,
    'search_query_too_short');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('a visitor without an account cannot use the map',
    $q$SELECT * FROM public.activities_in_bbox(0.5, 41.5, 1.2, 41.7)$q$,
    'permission denied for function activities_in_bbox');

ROLLBACK;
