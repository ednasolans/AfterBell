-- #177: which enrolments can be paid, how much, and the prices of activities.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payment_preparation.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- A club and two families
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c7700000-0000-0000-0000-00000000000a', 'prep-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c7700000-0000-0000-0000-0000000000f1', 'prep-family-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c7700000-0000-0000-0000-0000000000f2', 'prep-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT v.id::uuid, m.family_group_id, v.name, '2018-03-01'
FROM (VALUES
    ('a7700000-0000-0000-0000-000000000001', 'c7700000-0000-0000-0000-0000000000f1', 'Anna'),
    ('a7700000-0000-0000-0000-000000000002', 'c7700000-0000-0000-0000-0000000000f2', 'Marc')
) AS v(id, account, name)
JOIN public.family_group_members m ON m.account_id = v.account::uuid;

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('b7700000-0000-0000-0000-00000000000a', 'c7700000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('c7700000-0000-0000-0000-00000000000a', 'Club', 'sports_club', '{football}', 'b7700000-0000-0000-0000-00000000000a', 'club@test.com');

-- Football (12,50 € per term), a free activity and one that will be unpublished
INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
)
SELECT v.id::uuid, 'c7700000-0000-0000-0000-00000000000a', 'b7700000-0000-0000-0000-00000000000a',
       v.title, 'football', '{7-9}', '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]',
       v.price, 'per_term', 10, 'published'
FROM (VALUES
    ('d7700000-0000-0000-0000-000000000001', 'Football', 12.50),
    ('d7700000-0000-0000-0000-000000000002', 'Free games', 0),
    ('d7700000-0000-0000-0000-000000000003', 'Closed', 20)
) AS v(id, title, price);

INSERT INTO public.enrolment_requests (id, activity_id, customer_id, family_profile_id, status) VALUES
    ('e7700000-0000-0000-0000-000000000001', 'd7700000-0000-0000-0000-000000000001', 'c7700000-0000-0000-0000-0000000000f1', 'a7700000-0000-0000-0000-000000000001', 'accepted'),
    ('e7700000-0000-0000-0000-000000000002', 'd7700000-0000-0000-0000-000000000002', 'c7700000-0000-0000-0000-0000000000f1', 'a7700000-0000-0000-0000-000000000001', 'accepted'),
    ('e7700000-0000-0000-0000-000000000003', 'd7700000-0000-0000-0000-000000000003', 'c7700000-0000-0000-0000-0000000000f1', 'a7700000-0000-0000-0000-000000000001', 'accepted'),
    ('e7700000-0000-0000-0000-000000000004', 'd7700000-0000-0000-0000-000000000001', 'c7700000-0000-0000-0000-0000000000f2', 'a7700000-0000-0000-0000-000000000002', 'pending');

UPDATE public.activities SET status = 'draft' WHERE id = 'd7700000-0000-0000-0000-000000000003';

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

-- ----------------------------------------------------------------- prices
SELECT pg_temp.expect('a price under 0,50 € cannot be charged',
    $q$UPDATE public.activities SET price = 0.49 WHERE id = 'd7700000-0000-0000-0000-000000000001'$q$,
    'new row for relation "activities" violates check constraint "activity_price_is_valid"');
SELECT pg_temp.expect('a negative price is still rejected',
    $q$UPDATE public.activities SET price = -1 WHERE id = 'd7700000-0000-0000-0000-000000000001'$q$,
    'new row for relation "activities" violates check constraint "activity_price_is_valid"');
SELECT pg_temp.expect('0,50 € is the lowest price',
    $q$UPDATE public.activities SET price = 0.50 WHERE id = 'd7700000-0000-0000-0000-000000000003'$q$);
SELECT pg_temp.expect('an activity can be free',
    $q$UPDATE public.activities SET price = 0 WHERE id = 'd7700000-0000-0000-0000-000000000003'$q$);
UPDATE public.activities SET price = 20 WHERE id = 'd7700000-0000-0000-0000-000000000003';

-- ----------------------------------------------------------------- the family
DO $$ BEGIN PERFORM pg_temp.login('c7700000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('one period of the price, in cents, with no payment in progress',
    (SELECT concat_ws(' ', amount_cents, price_period, activity_title, coalesce(pending_payment_intent_id, 'none'))
     FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000001')),
    '1250 per_term Football none');
SELECT pg_temp.expect('a free activity is not paid',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000002')$q$,
    'This activity is free');
SELECT pg_temp.expect('an activity that is not published any more is not paid',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000003')$q$,
    'This activity is not available');
SELECT pg_temp.expect('the request of another family cannot be paid',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000004')$q$,
    'Not the requesting customer');
SELECT pg_temp.expect('an unknown request',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-0000000000ff')$q$,
    'Request not found');

RESET ROLE;

-- A payment in progress is returned, to reuse its PaymentIntent
INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
VALUES ('e7700000-0000-0000-0000-000000000001', 1000, 'per_term', 'pi_old_price');

SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the payment in progress, with the amount it was created with',
    (SELECT concat_ws(' ', amount_cents, pending_payment_intent_id, pending_amount_cents)
     FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000001')),
    '1250 pi_old_price 1000');
RESET ROLE;

UPDATE public.payments SET status = 'succeeded', paid_at = now()
WHERE stripe_payment_intent_id = 'pi_old_price';

SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a paid enrolment is not paid again',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000001')$q$,
    'This enrolment is already paid');
RESET ROLE;

-- The other family: its request is still pending
DO $$ BEGIN PERFORM pg_temp.login('c7700000-0000-0000-0000-0000000000f2'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('a pending request cannot be paid',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000004')$q$,
    'Only accepted enrolments can be paid');
RESET ROLE;

-- Nobody without a session
SET LOCAL ROLE anon;
SELECT pg_temp.expect('a visitor cannot prepare a payment',
    $q$SELECT * FROM public.prepare_enrolment_payment('e7700000-0000-0000-0000-000000000001')$q$,
    'permission denied for function prepare_enrolment_payment');
RESET ROLE;

-- ----------------------------------------------------------------- the Edge Functions
SET LOCAL ROLE service_role;
SELECT pg_temp.expect('a cancelled PaymentIntent can be deleted, to start a new one',
    $q$DELETE FROM public.payments WHERE stripe_payment_intent_id = 'pi_old_price'$q$);
RESET ROLE;

ROLLBACK;
