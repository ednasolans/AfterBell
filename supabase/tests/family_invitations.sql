-- #251: an invitation link adds another adult to a family group.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/family_invitations.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Parent 1 has a family with a profile; parent 2, parent 3 and parent 4 are new
-- accounts (each one gets an empty family group); grandma has her own profile
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c2510000-0000-0000-0000-0000000000f1', 'invite-parent1@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f2', 'invite-parent2@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f3', 'invite-parent3@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f4', 'invite-parent4@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f5', 'invite-grandma@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-00000000000a', 'invite-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (family_group_id, first_name, date_of_birth)
SELECT family_group_id, 'Anna', '2018-03-01' FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f1';
INSERT INTO public.family_profiles (family_group_id, first_name, date_of_birth)
SELECT family_group_id, 'Rosa', '1955-05-01' FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f5';

CREATE TEMP TABLE t (name text PRIMARY KEY, value text);
GRANT ALL ON t TO authenticated;
INSERT INTO t
SELECT 'group1', family_group_id::text FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f1';
INSERT INTO t
SELECT 'group2', family_group_id::text FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f2';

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

SET LOCAL ROLE authenticated;

-- Creating ------------------------------------------------------------------
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f1');
INSERT INTO t SELECT 'token', public.create_family_invitation();
INSERT INTO t SELECT 'token2', public.create_family_invitation();

SELECT pg_temp.check('the token is 32 hex characters',
    (SELECT (value ~ '^[0-9a-f]{32}$')::text FROM t WHERE name = 'token'), 'true');
SELECT pg_temp.check('each invitation has its own token',
    (SELECT count(DISTINCT value)::text FROM t WHERE name IN ('token', 'token2')), '2');
SELECT pg_temp.expect('families cannot read the invitations',
    'SELECT * FROM public.family_invitations', 'permission denied for table family_invitations');

SELECT pg_temp.login('c2510000-0000-0000-0000-00000000000a');
SELECT pg_temp.expect('a company cannot invite',
    'SELECT public.create_family_invitation()', 'Only family accounts can invite to a family');

-- Accepting -----------------------------------------------------------------
SELECT pg_temp.expect('a company cannot join',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'token')),
    'Only family accounts can join a family');

SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f1');
SELECT pg_temp.expect('the member who invites is already in the family',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'token')),
    'You are already in this family');

SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f5');
SELECT pg_temp.expect('a family with profiles cannot join another one',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'token')),
    'Your family already has profiles');

SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f2');
SELECT pg_temp.expect('an unknown token is rejected',
    'SELECT public.accept_family_invitation(''nope'')', 'Invitation not found');
SELECT pg_temp.check('a new parent joins the family',
    (SELECT public.accept_family_invitation((SELECT value FROM t WHERE name = 'token')))::text,
    (SELECT value FROM t WHERE name = 'group1'));
SELECT pg_temp.check('the new parent sees the profiles of the family',
    (SELECT string_agg(first_name, ',') FROM public.family_profiles), 'Anna');
SELECT pg_temp.check('the new parent reads the family group',
    (SELECT count(*)::text FROM public.family_groups), '1');

RESET ROLE;
SELECT pg_temp.check('the old empty group is deleted',
    (SELECT count(*)::text FROM public.family_groups WHERE id = (SELECT value FROM t WHERE name = 'group2')::uuid), '0');
SELECT pg_temp.check('the invitation is marked as used',
    (SELECT (used_by = 'c2510000-0000-0000-0000-0000000000f2' AND used_at IS NOT NULL)::text
     FROM public.family_invitations WHERE token = (SELECT value FROM t WHERE name = 'token')), 'true');
SET LOCAL ROLE authenticated;

SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f3');
SELECT pg_temp.expect('a link can be used only once',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'token')),
    'This invitation has already been used');

RESET ROLE;
UPDATE public.family_invitations SET expires_at = now() - interval '1 minute'
WHERE token = (SELECT value FROM t WHERE name = 'token2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('an expired link is rejected',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'token2')),
    'This invitation has expired');

-- The new parent can invite too, and both parents keep the family
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f2');
INSERT INTO t SELECT 'token3', public.create_family_invitation();
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f4');
SELECT pg_temp.check('a member who joined can invite another adult',
    (SELECT public.accept_family_invitation((SELECT value FROM t WHERE name = 'token3')))::text,
    (SELECT value FROM t WHERE name = 'group1'));

RESET ROLE;
SELECT pg_temp.check('the family has three adults',
    (SELECT count(*)::text FROM public.family_group_members WHERE family_group_id = (SELECT value FROM t WHERE name = 'group1')::uuid), '3');
SELECT pg_temp.check('an anonymous user cannot create invitations',
    has_function_privilege('anon', 'public.create_family_invitation()', 'EXECUTE')::text, 'false');
SELECT pg_temp.check('an anonymous user cannot accept invitations',
    has_function_privilege('anon', 'public.accept_family_invitation(text)', 'EXECUTE')::text, 'false');

ROLLBACK;
