-- #177: what the create-payment-intent Edge Function needs to charge an
-- accepted enrolment (C4). The rules live here, so they are the same for every
-- caller and are tested in SQL; the Edge Function only talks to Stripe.

-- ============================================================
-- 1. EVERY PRICE CAN BE CHARGED
-- ============================================================

-- Stripe does not accept less than 0.50 € (team decision, #177): an activity
-- is free (0) or costs 0.50 € or more
ALTER TABLE public.activities
    DROP CONSTRAINT activity_price_is_valid,
    ADD CONSTRAINT activity_price_is_valid CHECK (price = 0 OR price >= 0.50);

-- ============================================================
-- 2. PREPARING A PAYMENT
-- ============================================================

-- The amount to charge for an enrolment of the logged-in customer, and the
-- payment in progress if there is one (to reuse its PaymentIntent). Raises a
-- clear message when the enrolment cannot be paid.
CREATE FUNCTION public.prepare_enrolment_payment(p_request_id uuid)
RETURNS TABLE (
    amount_cents integer,
    price_period text,
    activity_id uuid,
    activity_title text,
    pending_payment_intent_id text,
    pending_amount_cents integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_request public.enrolment_requests%ROWTYPE;
    v_activity public.activities%ROWTYPE;
BEGIN
    SELECT * INTO v_request FROM public.enrolment_requests er WHERE er.id = p_request_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_request.customer_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Not the requesting customer' USING ERRCODE = '42501';
    END IF;
    IF v_request.status <> 'accepted' THEN
        RAISE EXCEPTION 'Only accepted enrolments can be paid' USING ERRCODE = '23514';
    END IF;
    IF public.enrolment_paid_at(p_request_id) IS NOT NULL THEN
        RAISE EXCEPTION 'This enrolment is already paid' USING ERRCODE = '23514';
    END IF;

    SELECT * INTO v_activity FROM public.activities a WHERE a.id = v_request.activity_id;
    -- Paying for something that is not offered any more makes no sense (team decision)
    IF v_activity.status <> 'published'
        OR (v_activity.end_date IS NOT NULL AND v_activity.end_date < current_date) THEN
        RAISE EXCEPTION 'This activity is not available' USING ERRCODE = '23514';
    END IF;
    IF v_activity.price = 0 THEN
        RAISE EXCEPTION 'This activity is free' USING ERRCODE = '23514';
    END IF;

    RETURN QUERY
    SELECT
        (v_activity.price * 100)::integer,
        v_activity.price_period,
        v_activity.id,
        v_activity.title,
        p.stripe_payment_intent_id,
        p.amount_cents
    FROM (SELECT 1) AS one
    LEFT JOIN public.payments p
        ON p.enrolment_request_id = p_request_id AND p.status = 'pending';
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_enrolment_payment(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_enrolment_payment(uuid) TO authenticated;

-- A pending payment whose PaymentIntent was cancelled in Stripe is deleted,
-- so the enrolment can start a new one
GRANT DELETE ON public.payments TO service_role;
