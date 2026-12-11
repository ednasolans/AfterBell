-- #190: ai_recommendation_cache, ai_recommendation_requests and register_ai_recommendation_request().
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/ai_recommendations.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ad000000-0000-0000-0000-0000000001a1', 'ai-recs-family@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ad000000-0000-0000-0000-0000000001a2', 'ai-recs-other@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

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

CREATE FUNCTION pg_temp.check(p_name text, p_actual text, p_expected text)
RETURNS text LANGUAGE sql AS $$
    SELECT CASE WHEN p_actual IS NOT DISTINCT FROM p_expected THEN 'ok   ' || p_name
                ELSE 'FAIL ' || p_name || ': got ' || coalesce(p_actual, 'NULL') END;
$$;

-- 1. The app cannot read or write the tables, nor call the function
SELECT set_config('request.jwt.claims',
    '{"sub":"ad000000-0000-0000-0000-0000000001a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('app cannot read the cache',
    $q$SELECT 1 FROM public.ai_recommendation_cache$q$,
    'permission denied for table ai_recommendation_cache');
SELECT pg_temp.expect('app cannot write the cache',
    $q$INSERT INTO public.ai_recommendation_cache (cache_key, user_id, result, expires_at) VALUES ('k', 'ad000000-0000-0000-0000-0000000001a1', '{}', now() + interval '1 day')$q$,
    'permission denied for table ai_recommendation_cache');
SELECT pg_temp.expect('app cannot read the requests',
    $q$SELECT 1 FROM public.ai_recommendation_requests$q$,
    'permission denied for table ai_recommendation_requests');
SELECT pg_temp.expect('app cannot call the rate limit',
    $q$SELECT public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 60)$q$,
    'permission denied for function register_ai_recommendation_request');
RESET ROLE;

-- 2. Without a session (anon) neither
SET LOCAL ROLE anon;
SELECT pg_temp.expect('anon cannot read the cache',
    $q$SELECT 1 FROM public.ai_recommendation_cache$q$,
    'permission denied for table ai_recommendation_cache');
SELECT pg_temp.expect('anon cannot read the requests',
    $q$SELECT 1 FROM public.ai_recommendation_requests$q$,
    'permission denied for table ai_recommendation_requests');
SELECT pg_temp.expect('anon cannot call the rate limit',
    $q$SELECT public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 60)$q$,
    'permission denied for function register_ai_recommendation_request');
RESET ROLE;

-- 3. The Edge Function (service role) counts the calls
SET LOCAL ROLE service_role;
SELECT pg_temp.check('first call allowed',
    public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'true');
SELECT pg_temp.check('second call allowed',
    public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'true');
SELECT pg_temp.check('third call over the limit',
    public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'false');
SELECT pg_temp.check('only allowed calls are counted',
    (SELECT count(*)::text FROM public.ai_recommendation_requests), '2');
SELECT pg_temp.check('the limit is per user',
    public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a2', 2, 60)::text, 'true');
SELECT pg_temp.check('unknown user is not allowed',
    public.register_ai_recommendation_request('00000000-0000-0000-0000-000000000000', 2, 60)::text, 'false');
SELECT pg_temp.expect('zero requests are rejected',
    $q$SELECT public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 0, 60)$q$,
    'Invalid rate-limit settings');
SELECT pg_temp.expect('more than 1000 requests are rejected',
    $q$SELECT public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 1001, 60)$q$,
    'Invalid rate-limit settings');
SELECT pg_temp.expect('a window of 0 minutes is rejected',
    $q$SELECT public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 0)$q$,
    'Invalid rate-limit settings');
SELECT pg_temp.expect('a window of more than a day is rejected',
    $q$SELECT public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 1441)$q$,
    'Invalid rate-limit settings');

-- Calls older than the window are not counted
UPDATE public.ai_recommendation_requests
SET requested_at = now() - interval '2 hours'
WHERE user_id = 'ad000000-0000-0000-0000-0000000001a1';
SELECT pg_temp.check('calls outside the window do not count',
    public.register_ai_recommendation_request('ad000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'true');
RESET ROLE;

-- 4. The cache only accepts valid rows
SET LOCAL ROLE service_role;
SELECT pg_temp.expect('cache accepts a valid row',
    $q$INSERT INTO public.ai_recommendation_cache (cache_key, user_id, result, expires_at) VALUES ('valid', 'ad000000-0000-0000-0000-0000000001a1', '{"items":[]}', now() + interval '1 day')$q$);
SELECT pg_temp.expect('cache rejects a result that is not an object',
    $q$INSERT INTO public.ai_recommendation_cache (cache_key, user_id, result, expires_at) VALUES ('k', 'ad000000-0000-0000-0000-0000000001a1', '[]', now() + interval '1 day')$q$,
    'new row for relation "ai_recommendation_cache" violates check constraint "ai_recommendation_cache_result_check"');
SELECT pg_temp.expect('cache rejects an expiry that is not after the creation',
    $q$INSERT INTO public.ai_recommendation_cache (cache_key, user_id, result, created_at, expires_at) VALUES ('k', 'ad000000-0000-0000-0000-0000000001a1', '{}', now(), now())$q$,
    'new row for relation "ai_recommendation_cache" violates check constraint "ai_recommendation_cache_check"');
SELECT pg_temp.expect('cache rejects a key longer than 200 characters',
    $q$INSERT INTO public.ai_recommendation_cache (cache_key, user_id, result, expires_at) VALUES (repeat('a', 201), 'ad000000-0000-0000-0000-0000000001a1', '{}', now() + interval '1 day')$q$,
    'new row for relation "ai_recommendation_cache" violates check constraint "ai_recommendation_cache_cache_key_check"');
SELECT pg_temp.expect('cache accepts a key of exactly 200 characters',
    $q$INSERT INTO public.ai_recommendation_cache (cache_key, user_id, result, expires_at) VALUES (repeat('a', 200), 'ad000000-0000-0000-0000-0000000001a1', '{}', now() + interval '1 day')$q$);
RESET ROLE;

-- 5. Deleting the account deletes its cache and its requests
DELETE FROM auth.users WHERE id = 'ad000000-0000-0000-0000-0000000001a1';
SELECT pg_temp.check('the cache is deleted with the account',
    (SELECT count(*)::text FROM public.ai_recommendation_cache WHERE user_id = 'ad000000-0000-0000-0000-0000000001a1'), '0');
SELECT pg_temp.check('the requests are deleted with the account',
    (SELECT count(*)::text FROM public.ai_recommendation_requests WHERE user_id = 'ad000000-0000-0000-0000-0000000001a1'), '0');
SELECT pg_temp.check('the requests of other accounts stay',
    (SELECT count(*)::text FROM public.ai_recommendation_requests WHERE user_id = 'ad000000-0000-0000-0000-0000000001a2'), '1');

ROLLBACK;
