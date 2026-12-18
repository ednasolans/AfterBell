-- #257: the list of the family's requests returns the dates of each activity,
-- so the Enrolments tab can show them and mark ended enrolments as expired.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/enrolment_dates.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- One club and two families
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c2570000-0000-0000-0000-00000000000a', 'dates-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c2570000-0000-0000-0000-0000000000f1', 'dates-family-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2570000-0000-0000-0000-0000000000f2', 'dates-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT v.id::uuid, m.family_group_id, v.name, v.birth::date
FROM (VALUES
    ('a2570000-0000-0000-0000-000000000001', 'c2570000-0000-0000-0000-0000000000f1', 'Anna', '2018-03-01'),
    ('a2570000-0000-0000-0000-000000000002', 'c2570000-0000-0000-0000-0000000000f2', 'Marc', '2017-01-10')
) AS v(id, account, name, birth)
JOIN public.family_group_members m ON m.account_id = v.account::uuid;

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('b2570000-0000-0000-0000-00000000000a', 'c2570000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('c2570000-0000-0000-0000-00000000000a', 'Club', 'sports_club', '{football}', 'b2570000-0000-0000-0000-00000000000a', 'club@test.com');

-- A temporary activity with dates and a whole-year one without them
INSERT INTO public.activities (
    id, provider_id, address_id, title, category, type, target_age_ranges, schedule,
    price, price_period, max_participants, start_date, end_date, status
) VALUES
    ('d2570000-0000-0000-0000-000000000001', 'c2570000-0000-0000-0000-00000000000a',
     'b2570000-0000-0000-0000-00000000000a', 'Summer camp', 'football', 'temporary', '{7-9}',
     '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 30, 'per_month', 10,
     '2027-07-01', '2027-07-31', 'published'),
    ('d2570000-0000-0000-0000-000000000002', 'c2570000-0000-0000-0000-00000000000a',
     'b2570000-0000-0000-0000-00000000000a', 'Football', 'football', 'whole_year', '{7-9}',
     '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 30, 'per_month', 10,
     NULL, NULL, 'published');

INSERT INTO public.enrolment_requests (id, activity_id, customer_id, family_profile_id, status) VALUES
    ('e2570000-0000-0000-0000-000000000001', 'd2570000-0000-0000-0000-000000000001', 'c2570000-0000-0000-0000-0000000000f1', 'a2570000-0000-0000-0000-000000000001', 'accepted'),
    ('e2570000-0000-0000-0000-000000000002', 'd2570000-0000-0000-0000-000000000002', 'c2570000-0000-0000-0000-0000000000f1', 'a2570000-0000-0000-0000-000000000001', 'accepted'),
    ('e2570000-0000-0000-0000-000000000003', 'd2570000-0000-0000-0000-000000000001', 'c2570000-0000-0000-0000-0000000000f2', 'a2570000-0000-0000-0000-000000000002', 'pending');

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

-- ----------------------------------------------------------------- family A
DO $$ BEGIN PERFORM pg_temp.login('c2570000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('a temporary activity has its dates',
    (SELECT activity_start_date || ' ' || activity_end_date FROM public.my_enrolment_requests()
     WHERE activity_title = 'Summer camp'),
    '2027-07-01 2027-07-31');
SELECT pg_temp.check('a whole-year activity has no dates',
    (SELECT coalesce(activity_start_date::text, 'none') || ' ' || coalesce(activity_end_date::text, 'none')
     FROM public.my_enrolment_requests() WHERE activity_title = 'Football'),
    'none none');
SELECT pg_temp.check('a family only reads its own requests',
    (SELECT string_agg(family_profile_name, ',') FROM public.my_enrolment_requests()),
    'Anna,Anna');

RESET ROLE;

-- ----------------------------------------------------------------- family B
DO $$ BEGIN PERFORM pg_temp.login('c2570000-0000-0000-0000-0000000000f2'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('another family does not read the enrolments of family A',
    (SELECT string_agg(family_profile_name || ':' || status, ',') FROM public.my_enrolment_requests()),
    'Marc:pending');

RESET ROLE;

-- ----------------------------------------------------------------- without a session
SET LOCAL ROLE anon;
SELECT CASE WHEN has_function_privilege('anon', 'public.my_enrolment_requests(integer, integer)', 'EXECUTE')
            THEN 'FAIL users without a session cannot list requests'
            ELSE 'ok   users without a session cannot list requests' END;
RESET ROLE;

ROLLBACK;
