-- #178: the stripe-webhook marks payments as succeeded.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payment_webhook.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;
SET LOCAL TimeZone = 'UTC';

-- A club and a family
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('c7800000-0000-0000-0000-00000000000a', 'hook-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('c7800000-0000-0000-0000-0000000000f1', 'hook-family@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT 'a7800000-0000-0000-0000-000000000001', m.family_group_id, 'Anna', '2018-03-01'
FROM public.family_group_members m WHERE m.account_id = 'c7800000-0000-0000-0000-0000000000f1';

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('b7800000-0000-0000-0000-00000000000a', 'c7800000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('c7800000-0000-0000-0000-00000000000a', 'Club', 'sports_club', '{football}', 'b7800000-0000-0000-0000-00000000000a', 'club@test.com');

INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
) VALUES (
    'd7800000-0000-0000-0000-000000000001', 'c7800000-0000-0000-0000-00000000000a',
    'b7800000-0000-0000-0000-00000000000a', 'Football', 'football', '{7-9}',
    '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 12.50, 'per_term', 10, 'published'
);

INSERT INTO public.enrolment_requests (id, activity_id, customer_id, family_profile_id, status) VALUES
    ('e7800000-0000-0000-0000-000000000001', 'd7800000-0000-0000-0000-000000000001',
     'c7800000-0000-0000-0000-0000000000f1', 'a7800000-0000-0000-0000-000000000001', 'accepted');

INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
VALUES ('e7800000-0000-0000-0000-000000000001', 1250, 'per_term', 'pi_hook_1');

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

-- ----------------------------------------------------------------- only the webhook
DO $$ BEGIN PERFORM pg_temp.login('c7800000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('the family cannot mark its own payment as paid',
    $q$SELECT public.mark_payment_succeeded('pi_hook_1', 1250, now())$q$,
    'permission denied for function mark_payment_succeeded');
RESET ROLE;

SET LOCAL ROLE anon;
SELECT pg_temp.expect('a visitor cannot mark a payment as paid',
    $q$SELECT public.mark_payment_succeeded('pi_hook_1', 1250, now())$q$,
    'permission denied for function mark_payment_succeeded');
RESET ROLE;

-- ----------------------------------------------------------------- the webhook
SET LOCAL ROLE service_role;
SELECT pg_temp.check('a PaymentIntent of another environment is ignored',
    public.mark_payment_succeeded('pi_elsewhere', 1250, '2027-01-10 10:00+00'), 'unknown');
-- Stripe charged 13 €: the provider changed the price while the family paid
SELECT pg_temp.check('a succeeded PaymentIntent marks the payment',
    public.mark_payment_succeeded('pi_hook_1', 1300, '2027-01-10 10:00+00'), 'marked');
SELECT pg_temp.check('the event is sent again: nothing changes',
    public.mark_payment_succeeded('pi_hook_1', 1300, '2027-01-11 09:00+00'), 'already_paid');
RESET ROLE;

SELECT pg_temp.check('succeeded, with the amount Stripe charged and the time of the first event',
    (SELECT concat_ws(' ', status, amount_cents, paid_at) FROM public.payments
     WHERE stripe_payment_intent_id = 'pi_hook_1'),
    'succeeded 1300 2027-01-10 10:00:00+00');

-- The family sees the enrolment as paid and cannot cancel it
DO $$ BEGIN PERFORM pg_temp.login('c7800000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the enrolment is paid',
    (SELECT paid_at::text FROM public.my_enrolment_requests()
     WHERE id = 'e7800000-0000-0000-0000-000000000001'),
    '2027-01-10 10:00:00+00');
SELECT pg_temp.expect('a paid enrolment cannot be cancelled',
    $q$SELECT public.cancel_enrolment_request('e7800000-0000-0000-0000-000000000001')$q$,
    'A paid enrolment cannot be cancelled');
RESET ROLE;

-- A second PaymentIntent of the same enrolment is also paid: it is reported,
-- and the payment stays pending
INSERT INTO public.payments (enrolment_request_id, amount_cents, price_period, stripe_payment_intent_id)
VALUES ('e7800000-0000-0000-0000-000000000001', 1300, 'per_term', 'pi_hook_2');
SET LOCAL ROLE service_role;
SELECT pg_temp.check('paying an enrolment twice is reported',
    public.mark_payment_succeeded('pi_hook_2', 1300, now()), 'duplicate');
RESET ROLE;
SELECT pg_temp.check('the second payment stays pending',
    (SELECT status FROM public.payments WHERE stripe_payment_intent_id = 'pi_hook_2'), 'pending');

ROLLBACK;
