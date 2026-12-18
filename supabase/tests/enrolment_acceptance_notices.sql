-- #260: the dot of accepted requests (unseen count, mark as seen) and the
-- push that is claimed once when a provider accepts a request.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/enrolment_acceptance_notices.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Two clubs and two families. Family A uses the app in Catalan.
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c2600000-0000-0000-0000-00000000000a', 'notice-club-a@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c2600000-0000-0000-0000-00000000000b', 'notice-club-b@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c2600000-0000-0000-0000-0000000000f1', 'notice-family-a@test.com', '{"account_type":"customer","preferred_language":"ca"}', 'authenticated', 'authenticated'),
    ('c2600000-0000-0000-0000-0000000000f2', 'notice-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT v.id::uuid, m.family_group_id, v.name, v.birth::date
FROM (VALUES
    ('a2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-0000000000f1', 'Anna', '2018-03-01'),
    ('a2600000-0000-0000-0000-000000000002', 'c2600000-0000-0000-0000-0000000000f1', 'Pau', '2019-06-15'),
    ('a2600000-0000-0000-0000-000000000003', 'c2600000-0000-0000-0000-0000000000f2', 'Marc', '2017-01-10')
) AS v(id, account, name, birth)
JOIN public.family_group_members m ON m.account_id = v.account::uuid;

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('b2600000-0000-0000-0000-00000000000a', 'c2600000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('c2600000-0000-0000-0000-00000000000a', 'Club A', 'sports_club', '{football}', 'b2600000-0000-0000-0000-00000000000a', 'club-a@test.com');

INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
) VALUES (
    'd2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-00000000000a',
    'b2600000-0000-0000-0000-00000000000a', 'Football', 'football', '{7-9}',
    '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 30, 'per_month', 10, 'published'
);

-- Anna (family A) is accepted, Pau (family A) is pending, Marc (family B) is accepted
INSERT INTO public.enrolment_requests (id, activity_id, customer_id, family_profile_id, status, updated_at) VALUES
    ('e2600000-0000-0000-0000-000000000001', 'd2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-0000000000f1', 'a2600000-0000-0000-0000-000000000001', 'accepted', '2026-12-01 10:00+00'),
    ('e2600000-0000-0000-0000-000000000002', 'd2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-0000000000f1', 'a2600000-0000-0000-0000-000000000002', 'pending', '2026-12-01 10:00+00'),
    ('e2600000-0000-0000-0000-000000000003', 'd2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-0000000000f2', 'a2600000-0000-0000-0000-000000000003', 'accepted', '2026-12-01 10:00+00');

-- Two devices of family A, one of family B
INSERT INTO public.push_tokens (account_id, token, platform) VALUES
    ('c2600000-0000-0000-0000-0000000000f1', 'ExponentPushToken[anna-1]', 'android'),
    ('c2600000-0000-0000-0000-0000000000f1', 'ExponentPushToken[anna-2]', 'ios'),
    ('c2600000-0000-0000-0000-0000000000f2', 'ExponentPushToken[marc]', 'android');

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

-- ----------------------------------------------------------------- the push, claimed once
SET LOCAL ROLE service_role;

SELECT pg_temp.check('another provider cannot claim the push',
    (SELECT count(*)::text FROM public.claim_enrolment_acceptance_notification(
        'e2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-00000000000b')),
    '0');
SELECT pg_temp.check('a pending request has no push',
    (SELECT count(*)::text FROM public.claim_enrolment_acceptance_notification(
        'e2600000-0000-0000-0000-000000000002', 'c2600000-0000-0000-0000-00000000000a')),
    '0');
SELECT pg_temp.check('the provider claims the push to every device of the family, in its language',
    (SELECT string_agg(token || ':' || coalesce(language, '-') || ':' || activity_title, ',' ORDER BY token)
     FROM public.claim_enrolment_acceptance_notification(
        'e2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-00000000000a')),
    'ExponentPushToken[anna-1]:ca:Football,ExponentPushToken[anna-2]:ca:Football');
SELECT pg_temp.check('the push is only claimed once',
    (SELECT count(*)::text FROM public.claim_enrolment_acceptance_notification(
        'e2600000-0000-0000-0000-000000000001', 'c2600000-0000-0000-0000-00000000000a')),
    '0');
SELECT pg_temp.check('a family without a language gets none',
    (SELECT coalesce(language, '-') FROM public.claim_enrolment_acceptance_notification(
        'e2600000-0000-0000-0000-000000000003', 'c2600000-0000-0000-0000-00000000000a')),
    '-');

RESET ROLE;

-- ----------------------------------------------------------------- family A
DO $$ BEGIN PERFORM pg_temp.login('c2600000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('an accepted request is unseen, the pending one does not count',
    public.unseen_enrolments_count()::text, '1');
SELECT pg_temp.expect('the app cannot claim a push',
    $q$SELECT public.claim_enrolment_acceptance_notification('e2600000-0000-0000-0000-000000000003', 'c2600000-0000-0000-0000-00000000000a')$q$,
    'permission denied for function claim_enrolment_acceptance_notification');
SELECT pg_temp.expect('the app cannot read the notices',
    $q$SELECT * FROM public.enrolment_acceptance_notices$q$,
    'permission denied for table enrolment_acceptance_notices');
SELECT pg_temp.expect('the family opens its Enrolments tab',
    $q$SELECT public.mark_enrolments_seen()$q$);
SELECT pg_temp.check('then nothing is unseen', public.unseen_enrolments_count()::text, '0');

RESET ROLE;

SELECT pg_temp.check('seeing an enrolment does not change when the request changed',
    (SELECT updated_at::text FROM public.enrolment_requests WHERE id = 'e2600000-0000-0000-0000-000000000001'),
    (SELECT '2026-12-01 10:00:00+00'::timestamptz::text));
SELECT pg_temp.check('the push sent before is kept when it is seen',
    (SELECT (notified_at IS NOT NULL AND seen_at IS NOT NULL)::text FROM public.enrolment_acceptance_notices
     WHERE enrolment_request_id = 'e2600000-0000-0000-0000-000000000001'),
    'true');

-- Pau is accepted later: a new dot
UPDATE public.enrolment_requests SET status = 'accepted' WHERE id = 'e2600000-0000-0000-0000-000000000002';

DO $$ BEGIN PERFORM pg_temp.login('c2600000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('a request accepted later is unseen again', public.unseen_enrolments_count()::text, '1');
RESET ROLE;

-- ----------------------------------------------------------------- family B
DO $$ BEGIN PERFORM pg_temp.login('c2600000-0000-0000-0000-0000000000f2'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('family B only counts its own requests', public.unseen_enrolments_count()::text, '1');
SELECT pg_temp.expect('family B opens its Enrolments tab', $q$SELECT public.mark_enrolments_seen()$q$);

RESET ROLE;

DO $$ BEGIN PERFORM pg_temp.login('c2600000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('family B seeing its enrolments does not clear the dot of family A',
    public.unseen_enrolments_count()::text, '1');
RESET ROLE;

-- ----------------------------------------------------------------- without a session
SELECT CASE WHEN has_function_privilege('anon', 'public.unseen_enrolments_count()', 'EXECUTE')
              OR has_function_privilege('anon', 'public.mark_enrolments_seen()', 'EXECUTE')
            THEN 'FAIL users without a session cannot use the dot'
            ELSE 'ok   users without a session cannot use the dot' END;

ROLLBACK;
