-- #158: push_tokens, search_interests and notification_log, their permissions
-- and the functions register_push_token() and save_search_interest().
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/notifications.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Two families and one club
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ac000000-0000-0000-0000-00000000000a', 'notify-family-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ac000000-0000-0000-0000-00000000000b', 'notify-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ac000000-0000-0000-0000-00000000000c', 'notify-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated');

-- Two activities of the club for the notification log
INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('ad000000-0000-0000-0000-00000000000c', 'ac000000-0000-0000-0000-00000000000c', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
)
SELECT v.id::uuid, 'ac000000-0000-0000-0000-00000000000c', 'ad000000-0000-0000-0000-00000000000c', v.title, 'tennis', '{7-9}',
       '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 10, 'per_month', 10, 'draft'
FROM (VALUES
    ('ae000000-0000-0000-0000-000000000001', 'Tennis'),
    ('ae000000-0000-0000-0000-000000000002', 'Tennis camp')
) AS v(id, title);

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

GRANT EXECUTE ON FUNCTION pg_temp.expect(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.check(text, text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION pg_temp.rows_changed(text) TO authenticated, anon;

-- ----------------------------------------------------------------- push tokens
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('a family registers an Expo push token',
    $q$SELECT public.register_push_token('ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android')$q$);
SELECT pg_temp.check('the family reads its token',
    (SELECT platform FROM public.push_tokens), 'android');
SELECT pg_temp.expect('registering the same token again is accepted',
    $q$SELECT public.register_push_token('ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android')$q$);
SELECT pg_temp.check('registering again does not duplicate the token',
    (SELECT count(*)::text FROM public.push_tokens), '1');
SELECT pg_temp.expect('the ExpoPushToken format is accepted',
    $q$SELECT public.register_push_token('ExpoPushToken[bbbbbbbbbbbbbbbbbbbbbb]', 'ios')$q$);
SELECT pg_temp.expect('a token with another format is rejected',
    $q$SELECT public.register_push_token('not-a-token', 'android')$q$,
    'new row for relation "push_tokens" violates check constraint "push_tokens_token_check"');
SELECT pg_temp.expect('an unknown platform is rejected',
    $q$SELECT public.register_push_token('ExponentPushToken[cccccccccccccccccccccc]', 'web')$q$,
    'new row for relation "push_tokens" violates check constraint "push_tokens_platform_check"');
SELECT pg_temp.expect('the app cannot insert tokens directly',
    $q$INSERT INTO public.push_tokens (token, platform) VALUES ('ExponentPushToken[dddddddddddddddddddddd]', 'ios')$q$,
    'permission denied for table push_tokens');
SELECT pg_temp.expect('the app cannot change a token directly',
    $q$UPDATE public.push_tokens SET account_id = 'ac000000-0000-0000-0000-00000000000b'$q$,
    'permission denied for table push_tokens');

-- now() is fixed within this test transaction. Give the earlier
-- registrations an older timestamp so eviction does not depend on UUIDs.
RESET ROLE;
UPDATE public.push_tokens SET last_seen_at = now() - interval '1 day'
WHERE account_id = 'ac000000-0000-0000-0000-00000000000a';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    FOR i IN 1..5 LOOP
        PERFORM public.register_push_token('ExponentPushToken[device' || i || ']', 'android');
    END LOOP;
END $$;
RESET ROLE;
UPDATE public.push_tokens SET last_seen_at = now() - interval '1 second'
WHERE account_id = 'ac000000-0000-0000-0000-00000000000a';
SET LOCAL ROLE authenticated;
SELECT public.register_push_token('ExponentPushToken[device6]', 'android');
SELECT pg_temp.check('an account keeps its 5 most recent tokens',
    (SELECT count(*)::text FROM public.push_tokens), '5');
SELECT pg_temp.check('the oldest token is dropped',
    (SELECT count(*)::text FROM public.push_tokens
     WHERE token = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]'), '0');

-- Family B cannot see or delete family A's tokens
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000b'); END $$;
SELECT pg_temp.check('another family does not read the tokens',
    (SELECT count(*)::text FROM public.push_tokens), '0');
SELECT pg_temp.check('another family cannot delete the tokens',
    pg_temp.rows_changed($q$DELETE FROM public.push_tokens$q$), '0');

-- Same phone, new login: the token moves to the new account
SELECT pg_temp.expect('a token moves to the account that registers it',
    $q$SELECT public.register_push_token('ExponentPushToken[device6]', 'android')$q$);
SELECT pg_temp.check('family B now owns the token',
    (SELECT count(*)::text FROM public.push_tokens WHERE token = 'ExponentPushToken[device6]'), '1');
SELECT pg_temp.check('family B deletes its own token (log out)',
    pg_temp.rows_changed($q$DELETE FROM public.push_tokens WHERE token = 'ExponentPushToken[device6]'$q$), '1');

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SELECT pg_temp.check('family A no longer has the moved token',
    (SELECT count(*)::text FROM public.push_tokens WHERE token = 'ExponentPushToken[device6]'), '0');

-- Providers do not receive notifications
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000c'); END $$;
SELECT pg_temp.expect('a provider cannot register a token',
    $q$SELECT public.register_push_token('ExponentPushToken[club]', 'android')$q$,
    'Only customer accounts receive notifications');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('users without a session cannot register a token',
    $q$SELECT public.register_push_token('ExponentPushToken[anon]', 'android')$q$,
    'permission denied for function register_push_token');
SELECT pg_temp.expect('users without a session cannot read tokens',
    $q$SELECT 1 FROM public.push_tokens$q$,
    'permission denied for table push_tokens');
RESET ROLE;

-- ----------------------------------------------------------------- search interests
DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('a family saves a searched category',
    $q$SELECT public.save_search_interest('tennis')$q$);
SELECT pg_temp.expect('saving the same category again is accepted',
    $q$SELECT public.save_search_interest('tennis')$q$);
SELECT pg_temp.check('the category is saved once',
    (SELECT count(*)::text FROM public.search_interests), '1');
SELECT pg_temp.expect('an unknown category is rejected',
    $q$SELECT public.save_search_interest('chess')$q$,
    'insert or update on table "search_interests" violates foreign key constraint "search_interests_category_fkey"');
SELECT pg_temp.expect('the app cannot insert interests directly',
    $q$INSERT INTO public.search_interests (category) VALUES ('football')$q$,
    'permission denied for table search_interests');
SELECT pg_temp.expect('the app cannot change the search date',
    $q$UPDATE public.search_interests SET last_searched_at = now() + interval '1 year'$q$,
    'permission denied for table search_interests');

-- Keeps the 20 most recent: save 21 categories more and tennis is the oldest
RESET ROLE;
INSERT INTO public.categories (name, category_type, label_ca, label_es, label_en)
SELECT 'test_category_' || i, 'individual', 'Test ' || i, 'Test ' || i, 'Test ' || i
FROM generate_series(1, 20) AS i;
UPDATE public.search_interests SET last_searched_at = now() - interval '1 day'
WHERE account_id = 'ac000000-0000-0000-0000-00000000000a';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    FOR i IN 1..20 LOOP
        PERFORM public.save_search_interest('test_category_' || i);
    END LOOP;
END $$;
SELECT pg_temp.check('an account keeps its 20 most recent interests',
    (SELECT count(*)::text FROM public.search_interests), '20');
SELECT pg_temp.check('the oldest interest is dropped',
    (SELECT count(*)::text FROM public.search_interests WHERE category = 'tennis'), '0');
SELECT pg_temp.expect('searching a category again brings it back',
    $q$SELECT public.save_search_interest('tennis')$q$);
SELECT pg_temp.check('the refreshed category is kept',
    (SELECT count(*)::text FROM public.search_interests WHERE category = 'tennis'), '1');

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000b'); END $$;
SELECT pg_temp.check('another family does not read the interests',
    (SELECT count(*)::text FROM public.search_interests), '0');
SELECT pg_temp.check('another family cannot delete the interests',
    pg_temp.rows_changed($q$DELETE FROM public.search_interests$q$), '0');

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SELECT pg_temp.check('a family deletes its own interest (preferences)',
    pg_temp.rows_changed($q$DELETE FROM public.search_interests WHERE category = 'tennis'$q$), '1');

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000c'); END $$;
SELECT pg_temp.expect('a provider cannot save interests',
    $q$SELECT public.save_search_interest('tennis')$q$,
    'Only customer accounts save search interests');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('users without a session cannot save interests',
    $q$SELECT public.save_search_interest('tennis')$q$,
    'permission denied for function save_search_interest');
RESET ROLE;

-- ----------------------------------------------------------------- notification log
-- Written by notify-new-activity with the secret key
SET LOCAL ROLE service_role;
SELECT pg_temp.expect('the backend logs a notification',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source)
       VALUES ('ac000000-0000-0000-0000-00000000000a', 'ae000000-0000-0000-0000-000000000001', 'New tennis', 'A new tennis activity in Lleida', 'ai')$q$);
SELECT pg_temp.expect('a second notification on the same day is rejected',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source)
       VALUES ('ac000000-0000-0000-0000-00000000000a', 'ae000000-0000-0000-0000-000000000002', 'New tennis', 'Another one', 'template')$q$,
    'duplicate key value violates unique constraint "notification_log_one_per_day"');
SELECT pg_temp.expect('the same activity on another day is rejected',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source, sent_on)
       VALUES ('ac000000-0000-0000-0000-00000000000a', 'ae000000-0000-0000-0000-000000000001', 'New tennis', 'Again', 'template', current_date + 1)$q$,
    'duplicate key value violates unique constraint "notification_log_once_per_activity"');
SELECT pg_temp.expect('another activity on another day is accepted',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source, sent_on)
       VALUES ('ac000000-0000-0000-0000-00000000000a', 'ae000000-0000-0000-0000-000000000002', 'New camp', 'A tennis camp', 'template', current_date + 1)$q$);
SELECT pg_temp.expect('another family gets a notification the same day',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source)
       VALUES ('ac000000-0000-0000-0000-00000000000b', 'ae000000-0000-0000-0000-000000000001', 'New tennis', 'A new tennis activity', 'ai')$q$);
SELECT pg_temp.expect('an unknown source is rejected',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source, sent_on)
       VALUES ('ac000000-0000-0000-0000-00000000000b', 'ae000000-0000-0000-0000-000000000002', 'T', 'B', 'manual', current_date + 1)$q$,
    'new row for relation "notification_log" violates check constraint "notification_log_source_check"');
SELECT pg_temp.expect('a body of 301 characters is rejected',
    format($q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source, sent_on)
       VALUES ('ac000000-0000-0000-0000-00000000000b', 'ae000000-0000-0000-0000-000000000002', 'T', %L, 'ai', current_date + 1)$q$, repeat('a', 301)),
    'new row for relation "notification_log" violates check constraint "notification_log_body_check"');
SELECT pg_temp.expect('a title of 101 characters is rejected',
    format($q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source, sent_on)
       VALUES ('ac000000-0000-0000-0000-00000000000b', 'ae000000-0000-0000-0000-000000000002', %L, 'B', 'ai', current_date + 1)$q$, repeat('a', 101)),
    'new row for relation "notification_log" violates check constraint "notification_log_title_check"');
SELECT pg_temp.check('the backend reads the tokens of every family',
    (SELECT (count(*) > 0)::text FROM public.push_tokens), 'true');
SELECT pg_temp.check('the backend reads the interests of every family',
    (SELECT (count(*) > 0)::text FROM public.search_interests), 'true');
RESET ROLE;

DO $$ BEGIN PERFORM pg_temp.login('ac000000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('the app cannot read the log',
    $q$SELECT 1 FROM public.notification_log$q$,
    'permission denied for table notification_log');
SELECT pg_temp.expect('the app cannot write the log',
    $q$INSERT INTO public.notification_log (account_id, activity_id, title, body, source)
       VALUES ('ac000000-0000-0000-0000-00000000000a', 'ae000000-0000-0000-0000-000000000001', 'T', 'B', 'ai')$q$,
    'permission denied for table notification_log');
RESET ROLE;

-- ----------------------------------------------------------------- deleting
DELETE FROM public.activities WHERE id = 'ae000000-0000-0000-0000-000000000001';
SELECT pg_temp.check('deleting an activity deletes its log rows',
    (SELECT count(*)::text FROM public.notification_log
     WHERE activity_id = 'ae000000-0000-0000-0000-000000000001'), '0');

DELETE FROM public.accounts WHERE id = 'ac000000-0000-0000-0000-00000000000a';
SELECT pg_temp.check('deleting the account deletes its tokens, interests and log',
    (SELECT (SELECT count(*) FROM public.push_tokens WHERE account_id = 'ac000000-0000-0000-0000-00000000000a')
          + (SELECT count(*) FROM public.search_interests WHERE account_id = 'ac000000-0000-0000-0000-00000000000a')
          + (SELECT count(*) FROM public.notification_log WHERE account_id = 'ac000000-0000-0000-0000-00000000000a'))::text,
    '0');

ROLLBACK;
