-- #160: notification_recipients() and claim_notifications().
-- Run on the local database; everything is rolled back:
--   Get-Content -Raw supabase/tests/notify_new_activity.sql | docker exec -i supabase_db_AfterBell psql -U postgres -d postgres
-- Every line of the result must start with "ok".
 
\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned
 
BEGIN;
 
-- One club and five families:
--   a  tennis, a phone, lives in Lleida        -> gets the Lleida activity
--   b  tennis, a phone, lives in Girona        -> not: another city
--   c  tennis, no phone                        -> not: nowhere to send it
--   d  music, a phone                          -> not: another category
--   e  tennis, two phones, no city             -> gets it on both phones
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('bc000000-0000-0000-0000-0000000000c0', 'recipients-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('bc000000-0000-0000-0000-00000000000a', 'recipients-a@test.com', '{"account_type":"customer","preferred_language":"ca"}', 'authenticated', 'authenticated'),
    ('bc000000-0000-0000-0000-00000000000b', 'recipients-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('bc000000-0000-0000-0000-00000000000c', 'recipients-c@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('bc000000-0000-0000-0000-00000000000d', 'recipients-d@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('bc000000-0000-0000-0000-00000000000e', 'recipients-e@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');
 
UPDATE public.family_groups SET city = 'Lleida'
WHERE id = (SELECT family_group_id FROM public.family_group_members
            WHERE account_id = 'bc000000-0000-0000-0000-00000000000a');
UPDATE public.family_groups SET city = 'Girona'
WHERE id = (SELECT family_group_id FROM public.family_group_members
            WHERE account_id = 'bc000000-0000-0000-0000-00000000000b');
 
INSERT INTO public.search_interests (account_id, category) VALUES
    ('bc000000-0000-0000-0000-00000000000a', 'tennis'),
    ('bc000000-0000-0000-0000-00000000000b', 'tennis'),
    ('bc000000-0000-0000-0000-00000000000c', 'tennis'),
    ('bc000000-0000-0000-0000-00000000000d', 'music'),
    ('bc000000-0000-0000-0000-00000000000e', 'tennis');
 
INSERT INTO public.push_tokens (account_id, token, platform) VALUES
    ('bc000000-0000-0000-0000-00000000000a', 'ExponentPushToken[family-a]', 'android'),
    ('bc000000-0000-0000-0000-00000000000b', 'ExponentPushToken[family-b]', 'android'),
    ('bc000000-0000-0000-0000-00000000000d', 'ExponentPushToken[family-d]', 'ios'),
    ('bc000000-0000-0000-0000-00000000000e', 'ExponentPushToken[family-e1]', 'android'),
    ('bc000000-0000-0000-0000-00000000000e', 'ExponentPushToken[family-e2]', 'ios');
 
-- Three tennis activities of the club in Lleida: two published, one draft.
-- Publishing needs a complete technical sheet; its triggers are not what
-- these tests check, so they are turned off while the rows are created.
INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('bd000000-0000-0000-0000-0000000000c0', 'bc000000-0000-0000-0000-0000000000c0', 'C/ Major', '1', '25001', 'LLEIDA', 'Lleida', 'Spain');
ALTER TABLE public.activities DISABLE TRIGGER USER;
INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
)
SELECT v.id::uuid, 'bc000000-0000-0000-0000-0000000000c0', 'bd000000-0000-0000-0000-0000000000c0', v.title, 'tennis', '{7-9}',
       '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 10, 'per_month', 10, v.status
FROM (VALUES
    ('be000000-0000-0000-0000-000000000001', 'Tennis', 'published'),
    ('be000000-0000-0000-0000-000000000002', 'Tennis camp', 'published'),
    ('be000000-0000-0000-0000-000000000003', 'Tennis (draft)', 'draft')
) AS v(id, title, status);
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
 
GRANT EXECUTE ON FUNCTION pg_temp.expect(text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION pg_temp.check(text, text, text) TO authenticated, service_role;
 
-- The tokens of the recipients, in order, as one text
CREATE FUNCTION pg_temp.recipient_tokens(p_activity_id uuid)
RETURNS text LANGUAGE sql AS $$
    SELECT coalesce(string_agg(token, ',' ORDER BY token), '')
    FROM public.notification_recipients(p_activity_id);
$$;
GRANT EXECUTE ON FUNCTION pg_temp.recipient_tokens(uuid) TO service_role;
 
-- ----------------------------------------------------------------- recipients
SET LOCAL ROLE service_role;
 
SELECT pg_temp.check('families of the category and the city get it, on every phone',
    pg_temp.recipient_tokens('be000000-0000-0000-0000-000000000001'),
    'ExponentPushToken[family-a],ExponentPushToken[family-e1],ExponentPushToken[family-e2]');
SELECT pg_temp.check('each recipient comes with the language of the app, if chosen',
    (SELECT string_agg(coalesce(language, '-'), ',' ORDER BY token)
     FROM public.notification_recipients('be000000-0000-0000-0000-000000000001')),
    'ca,-,-');
SELECT pg_temp.check('a draft activity has no recipients',
    pg_temp.recipient_tokens('be000000-0000-0000-0000-000000000003'), '');
SELECT pg_temp.check('an unknown activity has no recipients',
    pg_temp.recipient_tokens('be000000-0000-0000-0000-0000000000ff'), '');
 
-- ----------------------------------------------------------------- claiming
SELECT pg_temp.check('claiming returns each family once',
    (SELECT string_agg(id::text, ',' ORDER BY id) FROM public.claim_notifications(
        'be000000-0000-0000-0000-000000000001',
        ARRAY['bc000000-0000-0000-0000-00000000000a', 'bc000000-0000-0000-0000-00000000000e',
              'bc000000-0000-0000-0000-00000000000e']::uuid[],
        'New tennis in Lleida', 'Tennis for ages 7-9', 'ai') AS id),
    'bc000000-0000-0000-0000-00000000000a,bc000000-0000-0000-0000-00000000000e');
SELECT pg_temp.check('the notifications are logged',
    (SELECT count(*)::text FROM public.notification_log
     WHERE activity_id = 'be000000-0000-0000-0000-000000000001'), '2');
SELECT pg_temp.check('claiming the same activity again returns nobody',
    (SELECT count(*)::text FROM public.claim_notifications(
        'be000000-0000-0000-0000-000000000001',
        ARRAY['bc000000-0000-0000-0000-00000000000a']::uuid[],
        'New tennis in Lleida', 'Tennis for ages 7-9', 'template')), '0');
SELECT pg_temp.check('another activity on the same day returns nobody',
    (SELECT count(*)::text FROM public.claim_notifications(
        'be000000-0000-0000-0000-000000000002',
        ARRAY['bc000000-0000-0000-0000-00000000000a']::uuid[],
        'New tennis camp', 'A camp in Lleida', 'template')), '0');
SELECT pg_temp.check('families notified today are no longer recipients',
    pg_temp.recipient_tokens('be000000-0000-0000-0000-000000000002'), '');
SELECT pg_temp.expect('a text the log does not accept is rejected',
    $q$SELECT public.claim_notifications('be000000-0000-0000-0000-000000000002',
        ARRAY['bc000000-0000-0000-0000-00000000000b']::uuid[], 'T', 'B', 'manual')$q$,
    'new row for relation "notification_log" violates check constraint "notification_log_source_check"');
RESET ROLE;
 
-- ----------------------------------------------------------------- the app
DO $$ BEGIN PERFORM set_config('request.jwt.claims',
    json_build_object('sub', 'bc000000-0000-0000-0000-0000000000c0', 'role', 'authenticated')::text, true); 
END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('the app cannot list the recipients',
    $q$SELECT * FROM public.notification_recipients('be000000-0000-0000-0000-000000000001')$q$,
    'permission denied for function notification_recipients');
SELECT pg_temp.expect('the app cannot claim notifications',
    $q$SELECT public.claim_notifications('be000000-0000-0000-0000-000000000002',
        ARRAY['bc000000-0000-0000-0000-00000000000b']::uuid[], 'T', 'B', 'ai')$q$,
    'permission denied for function claim_notifications');
RESET ROLE;
 
ROLLBACK;
 