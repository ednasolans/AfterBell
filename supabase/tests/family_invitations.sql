-- #251: an invitation link adds another adult to a family group, with their
-- own family profiles.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/family_invitations.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- The mother has a family with her son Marc; the father has his own
-- profile; the new parents 2 and 4 have empty families; another family invites
-- too; and a club has two activities
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c2510000-0000-0000-0000-0000000000f1', 'invite-mother@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f2', 'invite-parent2@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f3', 'invite-parent3@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f4', 'invite-parent4@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f5', 'invite-father@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-0000000000f6', 'invite-other@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c2510000-0000-0000-0000-00000000000a', 'invite-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT 'a2510000-0000-0000-0000-000000000001', family_group_id, 'Marc', '2018-03-01'
FROM public.family_group_members WHERE account_id = 'c2510000-0000-0000-0000-0000000000f1';
INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT 'a2510000-0000-0000-0000-000000000005', family_group_id, 'Pau', '1985-05-01'
FROM public.family_group_members WHERE account_id = 'c2510000-0000-0000-0000-0000000000f5';
UPDATE public.family_profiles
SET avatar_photo = 'data:image/png;base64,iVBORw0KGgo='
WHERE id = 'a2510000-0000-0000-0000-000000000001';
UPDATE public.family_groups SET city = 'Lleida'
WHERE id = (SELECT family_group_id FROM public.family_group_members
            WHERE account_id = 'c2510000-0000-0000-0000-0000000000f5');

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('b2510000-0000-0000-0000-00000000000a', 'c2510000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('c2510000-0000-0000-0000-00000000000a', 'Club', 'sports_club', '{football}', 'b2510000-0000-0000-0000-00000000000a', 'club@test.com');
INSERT INTO public.activities (id, provider_id, address_id, title, category, target_age_ranges, schedule,
                               price, price_period, max_participants, status)
SELECT id::uuid, 'c2510000-0000-0000-0000-00000000000a', 'b2510000-0000-0000-0000-00000000000a', title,
       'football', '{7-9,adult}', '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 0, 'per_month', 10, 'published'
FROM (VALUES ('d2510000-0000-0000-0000-000000000001', 'Football'),
             ('d2510000-0000-0000-0000-000000000002', 'Padel')) AS a(id, title);

-- Marc and Pau play football and Pau plays padel; the mother reviews
-- football, and the father reviews football and padel
INSERT INTO public.enrolment_requests (activity_id, customer_id, family_profile_id, status) VALUES
    ('d2510000-0000-0000-0000-000000000001', 'c2510000-0000-0000-0000-0000000000f1', 'a2510000-0000-0000-0000-000000000001', 'accepted'),
    ('d2510000-0000-0000-0000-000000000001', 'c2510000-0000-0000-0000-0000000000f5', 'a2510000-0000-0000-0000-000000000005', 'accepted'),
    ('d2510000-0000-0000-0000-000000000002', 'c2510000-0000-0000-0000-0000000000f5', 'a2510000-0000-0000-0000-000000000005', 'accepted');
INSERT INTO public.favourites (family_profile_id, activity_id)
VALUES ('a2510000-0000-0000-0000-000000000005', 'd2510000-0000-0000-0000-000000000002');

CREATE TEMP TABLE t (name text PRIMARY KEY, value text);
GRANT ALL ON t TO authenticated;
INSERT INTO t
SELECT 'group1', family_group_id::text FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f1';
INSERT INTO t
SELECT 'group2', family_group_id::text FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f2';
INSERT INTO t
SELECT 'group5', family_group_id::text FROM public.family_group_members
WHERE account_id = 'c2510000-0000-0000-0000-0000000000f5';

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

-- The reviews take the family of the author from the session
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f1');
INSERT INTO public.activity_reviews (activity_id, rating, body)
VALUES ('d2510000-0000-0000-0000-000000000001', 5, 'Mother: great');
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f5');
INSERT INTO public.activity_reviews (activity_id, rating, body)
VALUES ('d2510000-0000-0000-0000-000000000001', 3, 'Father: fine'),
       ('d2510000-0000-0000-0000-000000000002', 4, 'Father: good padel');

SET LOCAL ROLE authenticated;

-- Creating ------------------------------------------------------------------
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f1');
INSERT INTO t SELECT 'token', public.create_family_invitation();
INSERT INTO t SELECT 'token2', public.create_family_invitation();
INSERT INTO t SELECT 'tokenFather', public.create_family_invitation();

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

SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f2');
SELECT pg_temp.expect('an unknown token is rejected',
    'SELECT public.accept_family_invitation(''nope'')', 'Invitation not found');
SELECT pg_temp.check('a new parent without profiles joins the family',
    (SELECT public.accept_family_invitation((SELECT value FROM t WHERE name = 'token')))::text,
    (SELECT value FROM t WHERE name = 'group1'));
SELECT pg_temp.check('the new parent sees the profiles of the family',
    (SELECT string_agg(first_name, ',') FROM public.family_profiles), 'Marc');
SELECT pg_temp.check('the new family member can read the private avatar',
    (SELECT count(*)::text FROM public.family_profiles WHERE avatar_photo IS NOT NULL), '1');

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
SELECT pg_temp.check('a non-member cannot read the private avatar after reuse is denied',
    (SELECT count(*)::text FROM public.family_profiles WHERE avatar_photo IS NOT NULL), '0');

RESET ROLE;
UPDATE public.family_invitations SET expires_at = now() - interval '1 minute'
WHERE token = (SELECT value FROM t WHERE name = 'token2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('an expired link is rejected',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'token2')),
    'This invitation has expired');

-- The father brings his own profile -------------------------------------------
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f5');
SELECT pg_temp.check('a parent with his own profile joins the family',
    (SELECT public.accept_family_invitation((SELECT value FROM t WHERE name = 'tokenFather')))::text,
    (SELECT value FROM t WHERE name = 'group1'));
SELECT pg_temp.check('the family has the profiles of both parents',
    (SELECT string_agg(first_name, ',' ORDER BY first_name) FROM public.family_profiles), 'Marc,Pau');
SELECT pg_temp.check('the favourites of his profile are kept',
    (SELECT count(*)::text FROM public.favourites WHERE family_profile_id = 'a2510000-0000-0000-0000-000000000005'), '1');
SELECT pg_temp.check('his enrolment requests stay in his account',
    (SELECT count(*)::text FROM public.enrolment_requests WHERE customer_id = 'c2510000-0000-0000-0000-0000000000f5'), '2');

RESET ROLE;
SELECT pg_temp.check('his review of another activity moves to the family',
    (SELECT (family_group_id = (SELECT value FROM t WHERE name = 'group1')::uuid)::text
     FROM public.activity_reviews WHERE body = 'Father: good padel'), 'true');
SELECT pg_temp.check('for the same activity, the review of the family joined is kept',
    (SELECT string_agg(body, ',') FROM public.activity_reviews
     WHERE activity_id = 'd2510000-0000-0000-0000-000000000001'), 'Mother: great');
SELECT pg_temp.check('the town of his family is kept when the family joined has none',
    (SELECT city FROM public.family_groups WHERE id = (SELECT value FROM t WHERE name = 'group1')::uuid), 'Lleida');
SELECT pg_temp.check('his old group is deleted',
    (SELECT count(*)::text FROM public.family_groups WHERE id = (SELECT value FROM t WHERE name = 'group5')::uuid), '0');
SET LOCAL ROLE authenticated;

-- An adult who shares a family cannot take its profiles to another one
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f6');
INSERT INTO t SELECT 'tokenOther', public.create_family_invitation();
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f2');
SELECT pg_temp.expect('an adult who shares a family cannot join another one',
    format('SELECT public.accept_family_invitation(%L)', (SELECT value FROM t WHERE name = 'tokenOther')),
    'You already share a family with another adult');

-- The new parent can invite too
INSERT INTO t SELECT 'token3', public.create_family_invitation();
SELECT pg_temp.login('c2510000-0000-0000-0000-0000000000f4');
SELECT pg_temp.check('a member who joined can invite another adult',
    (SELECT public.accept_family_invitation((SELECT value FROM t WHERE name = 'token3')))::text,
    (SELECT value FROM t WHERE name = 'group1'));

RESET ROLE;
SELECT pg_temp.check('the family has four adults',
    (SELECT count(*)::text FROM public.family_group_members WHERE family_group_id = (SELECT value FROM t WHERE name = 'group1')::uuid), '4');
SELECT pg_temp.check('an anonymous user cannot create invitations',
    has_function_privilege('anon', 'public.create_family_invitation()', 'EXECUTE')::text, 'false');
SELECT pg_temp.check('an anonymous user cannot accept invitations',
    has_function_privilege('anon', 'public.accept_family_invitation(text)', 'EXECUTE')::text, 'false');

ROLLBACK;
