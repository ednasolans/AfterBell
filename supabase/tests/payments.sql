-- #176: payments of accepted enrolments and the payment status in the lists.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payments.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- The times of payment are compared as text
SET LOCAL TimeZone = 'UTC';

-- Two clubs and two families
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c7600000-0000-0000-0000-00000000000a', 'pay-club-a@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c7600000-0000-0000-0000-00000000000b', 'pay-club-b@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c7600000-0000-0000-0000-0000000000f1', 'pay-family-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('c7600000-0000-0000-0000-0000000000f2', 'pay-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT v.id::uuid, m.family_group_id, v.name, v.birth::date
FROM (VALUES
    ('a7600000-0000-0000-0000-000000000001', 'c7600000-0000-0000-0000-0000000000f1', 'Anna', '2018-03-01'),
    ('a7600000-0000-0000-0000-000000000002', 'c7600000-0000-0000-0000-0000000000f1', 'Pau', '2019-06-15'),
    ('a7600000-0000-0000-0000-000000000003', 'c7600000-0000-0000-0000-0000000000f2', 'Marc', '2017-01-10')
) AS v(id, account, name, birth)
JOIN public.family_group_members m ON m.account_id = v.account::uuid;

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('b7600000-0000-0000-0000-00000000000a', 'c7600000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('c7600000-0000-0000-0000-00000000000a', 'Club A', 'sports_club', '{football}', 'b7600000-0000-0000-0000-00000000000a', 'club-a@test.com');

INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
) VALUES (
    'd7600000-0000-0000-0000-000000000001', 'c7600000-0000-0000-0000-00000000000a',
    'b7600000-0000-0000-0000-00000000000a', 'Football', 'football', '{7-9}',
    '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 30, 'per_month', 10, 'published'
);

-- Anna (family A) will pay, Pau (family A) is accepted without paying,
-- Marc (family B) is accepted and has a payment in progress
INSERT INTO public.enrolment_requests (id, activity_id, customer_id, family_profile_id, status) VALUES
    ('e7600000-0000-0000-0000-000000000001', 'd7600000-0000-0000-0000-000000000001', 'c7600000-0000-0000-0000-0000000000f1', 'a7600000-0000-0000-0000-000000000001', 'accepted'),
    ('e7600000-0000-0000-0000-000000000002', 'd7600000-0000-0000-0000-000000000001', 'c7600000-0000-0000-0000-0000000000f1', 'a7600000-0000-0000-0000-000000000002', 'accepted'),
    ('e7600000-0000-0000-0000-000000000003', 'd7600000-0000-0000-0000-000000000001', 'c7600000-0000-0000-0000-0000000000f2', 'a7600000-0000-0000-0000-000000000003', 'accepted');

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

-- ----------------------------------------------------------------- the Edge Functions write
SET LOCAL ROLE service_role;

SELECT pg_temp.expect('the service role creates a payment',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000001', 3000, 'per_month', 'pi_anna')$q$);
SELECT pg_temp.expect('a payment is in euros',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, currency, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000003', 3000, 'usd', 'per_month', 'pi_usd')$q$,
    'new row for relation "payments" violates check constraint "payments_currency_check"');
SELECT pg_temp.expect('Stripe does not accept less than 50 cents',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000003', 49, 'per_month', 'pi_small')$q$,
    'new row for relation "payments" violates check constraint "payments_amount_cents_check"');
SELECT pg_temp.expect('the period is one of the price periods',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000003', 3000, 'per_century', 'pi_period')$q$,
    'new row for relation "payments" violates check constraint "payments_price_period_check"');
SELECT pg_temp.expect('a PaymentIntent belongs to one payment',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000003', 3000, 'per_month', 'pi_anna')$q$,
    'duplicate key value violates unique constraint "payments_stripe_payment_intent_id_key"');
SELECT pg_temp.expect('an enrolment has one payment in progress at most',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000001', 3000, 'per_month', 'pi_anna_again')$q$,
    'duplicate key value violates unique constraint "payments_one_pending_per_enrolment"');
SELECT pg_temp.expect('a succeeded payment has the time it was paid',
    $q$UPDATE public.payments SET status = 'succeeded' WHERE stripe_payment_intent_id = 'pi_anna'$q$,
    'new row for relation "payments" violates check constraint "payments_paid_at_when_succeeded"');
SELECT pg_temp.expect('a pending payment has no time of payment',
    $q$UPDATE public.payments SET paid_at = now() WHERE stripe_payment_intent_id = 'pi_anna'$q$,
    'new row for relation "payments" violates check constraint "payments_paid_at_when_succeeded"');
SELECT pg_temp.expect('the webhook marks the payment as succeeded',
    $q$UPDATE public.payments SET status = 'succeeded', paid_at = '2026-12-07 10:00+00'
       WHERE stripe_payment_intent_id = 'pi_anna'$q$);
SELECT pg_temp.expect('a paid enrolment cannot be paid again',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, status, paid_at, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000001', 3000, 'succeeded', now(), 'per_month', 'pi_anna_twice')$q$,
    'duplicate key value violates unique constraint "payments_one_succeeded_per_enrolment"');
SELECT pg_temp.expect('another family starts a payment',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000003', 3000, 'per_month', 'pi_marc')$q$);

RESET ROLE;

-- ----------------------------------------------------------------- the app only reads
DO $$ BEGIN PERFORM pg_temp.login('c7600000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('a family reads its payments',
    (SELECT string_agg(stripe_payment_intent_id, ',') FROM public.payments), 'pi_anna');
SELECT pg_temp.expect('a family cannot create a payment',
    $q$INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
       VALUES ('e7600000-0000-0000-0000-000000000002', 3000, 'per_month', 'pi_fake')$q$,
    'permission denied for table payments');
SELECT pg_temp.expect('a family cannot mark a payment as paid',
    $q$UPDATE public.payments SET status = 'succeeded', paid_at = now()
       WHERE stripe_payment_intent_id = 'pi_marc'$q$,
    'permission denied for table payments');
SELECT pg_temp.expect('a family cannot delete a payment',
    $q$DELETE FROM public.payments$q$,
    'permission denied for table payments');
SELECT pg_temp.expect('the payment status is only read through the lists',
    $q$SELECT public.enrolment_paid_at('e7600000-0000-0000-0000-000000000001')$q$,
    'permission denied for function enrolment_paid_at');

-- My requests: price of the activity and when each one was paid
SELECT pg_temp.check('my requests say which one is paid',
    (SELECT string_agg(family_profile_name || ':' || coalesce(paid_at::text, 'unpaid'), ',' ORDER BY family_profile_name)
     FROM public.my_enrolment_requests()),
    'Anna:2026-12-07 10:00:00+00,Pau:unpaid');
SELECT pg_temp.check('my requests have the price of the activity',
    (SELECT DISTINCT activity_price || ' ' || activity_price_period FROM public.my_enrolment_requests()),
    '30.00 per_month');

-- Cancelling
SELECT pg_temp.expect('a paid enrolment cannot be cancelled',
    $q$SELECT public.cancel_enrolment_request('e7600000-0000-0000-0000-000000000001')$q$,
    'A paid enrolment cannot be cancelled');
SELECT pg_temp.expect('an accepted enrolment without payment can be cancelled',
    $q$SELECT public.cancel_enrolment_request('e7600000-0000-0000-0000-000000000002')$q$);
SELECT pg_temp.check('the paid enrolment is still accepted',
    (SELECT status FROM public.my_enrolment_requests() WHERE family_profile_name = 'Anna'), 'accepted');

RESET ROLE;

-- Family B only sees its payment in progress
DO $$ BEGIN PERFORM pg_temp.login('c7600000-0000-0000-0000-0000000000f2'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('another family only reads its own payments',
    (SELECT string_agg(stripe_payment_intent_id, ',') FROM public.payments), 'pi_marc');
SELECT pg_temp.check('a payment in progress is not paid',
    (SELECT coalesce(paid_at::text, 'unpaid') FROM public.my_enrolment_requests()), 'unpaid');
SELECT pg_temp.expect('a family cannot cancel the enrolment of another family',
    $q$SELECT public.cancel_enrolment_request('e7600000-0000-0000-0000-000000000001')$q$,
    'Not the requesting customer');

RESET ROLE;

-- ----------------------------------------------------------------- the providers
DO $$ BEGIN PERFORM pg_temp.login('c7600000-0000-0000-0000-00000000000a'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('the provider reads the payments of its activities',
    (SELECT string_agg(stripe_payment_intent_id, ',' ORDER BY stripe_payment_intent_id) FROM public.payments),
    'pi_anna,pi_marc');
SELECT pg_temp.check('the provider sees which enrolments are paid',
    (SELECT string_agg(family_profile_name || ':' || coalesce(paid_at::text, 'unpaid'), ',' ORDER BY family_profile_name)
     FROM public.provider_enrolment_requests(p_status => 'accepted')),
    'Anna:2026-12-07 10:00:00+00,Marc:unpaid');
SELECT pg_temp.expect('a provider cannot change a payment',
    $q$UPDATE public.payments SET amount_cents = 100$q$,
    'permission denied for table payments');

RESET ROLE;

DO $$ BEGIN PERFORM pg_temp.login('c7600000-0000-0000-0000-00000000000b'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.check('another provider reads no payments',
    (SELECT count(*)::text FROM public.payments), '0');
SELECT pg_temp.check('another provider sees no enrolments',
    (SELECT count(*)::text FROM public.provider_enrolment_requests()), '0');

RESET ROLE;

-- Nobody without a session reads payments
SET LOCAL ROLE anon;
SELECT pg_temp.expect('a visitor cannot read payments',
    $q$SELECT 1 FROM public.payments$q$,
    'permission denied for table payments');
RESET ROLE;

-- ----------------------------------------------------------------- deleting
SELECT pg_temp.expect('the payments go with their enrolment',
    $q$DELETE FROM public.enrolment_requests WHERE id = 'e7600000-0000-0000-0000-000000000003'$q$);
SELECT pg_temp.check('no payment is left without its enrolment',
    (SELECT count(*)::text FROM public.payments WHERE stripe_payment_intent_id = 'pi_marc'), '0');

ROLLBACK;
