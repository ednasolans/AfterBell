-- #187: listing_ai_cache, listing_ai_requests and register_listing_ai_request().
-- Run on the local database; everything is rolled back:
--   Get-Content supabase/tests/listing_ai.sql | docker exec -i supabase_db_AfterBell psql -U postgres -d postgres
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ac000000-0000-0000-0000-0000000001a1', 'listing-family@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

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
    '{"sub":"ac000000-0000-0000-0000-0000000001a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('app cannot read the cache',
    $q$SELECT 1 FROM public.listing_ai_cache$q$,
    'permission denied for table listing_ai_cache');
SELECT pg_temp.expect('app cannot write the cache',
    $q$INSERT INTO public.listing_ai_cache (cache_key, result, expires_at) VALUES ('k', '{}', now() + interval '1 day')$q$,
    'permission denied for table listing_ai_cache');
SELECT pg_temp.expect('app cannot read the requests',
    $q$SELECT 1 FROM public.listing_ai_requests$q$,
    'permission denied for table listing_ai_requests');
SELECT pg_temp.expect('app cannot call the rate limit',
    $q$SELECT public.register_listing_ai_request('ac000000-0000-0000-0000-0000000001a1', 2, 60)$q$,
    'permission denied for function register_listing_ai_request');
RESET ROLE;

-- 2. The Edge Function (service role) counts the calls
SET LOCAL ROLE service_role;
SELECT pg_temp.check('first call allowed',
    public.register_listing_ai_request('ac000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'true');
SELECT pg_temp.check('second call allowed',
    public.register_listing_ai_request('ac000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'true');
SELECT pg_temp.check('third call over the limit',
    public.register_listing_ai_request('ac000000-0000-0000-0000-0000000001a1', 2, 60)::text, 'false');
SELECT pg_temp.check('only allowed calls are counted',
    (SELECT count(*)::text FROM public.listing_ai_requests), '2');
SELECT pg_temp.check('unknown user is not allowed',
    public.register_listing_ai_request('00000000-0000-0000-0000-000000000000', 2, 60)::text, 'false');
SELECT pg_temp.expect('invalid settings are rejected',
    $q$SELECT public.register_listing_ai_request('ac000000-0000-0000-0000-0000000001a1', 0, 60)$q$,
    'Invalid rate-limit settings');
SELECT pg_temp.expect('cache rejects a result that is not an object',
    $q$INSERT INTO public.listing_ai_cache (cache_key, result, expires_at) VALUES ('k', '[]', now() + interval '1 day')$q$,
    'new row for relation "listing_ai_cache" violates check constraint "listing_ai_cache_result_check"');
RESET ROLE;

ROLLBACK;