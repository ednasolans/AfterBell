-- #178: the stripe-webhook Edge Function marks a payment as succeeded when
-- Stripe confirms it. Only the service role can call this function, and the
-- webhook calls it only after verifying the Stripe signature.

-- Marks the payment of a PaymentIntent as succeeded and returns what happened:
--   marked        the payment is now succeeded (the enrolment is paid)
--   already_paid  it was already succeeded: Stripe sent the event again
--   unknown       no payment has this PaymentIntent (for example, it belongs
--                 to another environment that shares the Stripe test account)
--   duplicate     the enrolment was already paid with another PaymentIntent:
--                 the family paid twice and needs a refund (future work)
-- The amount is the one Stripe charged, so the table always matches Stripe.
CREATE FUNCTION public.mark_payment_succeeded(
    p_payment_intent_id text,
    p_amount_cents integer,
    p_paid_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_payment public.payments%ROWTYPE;
BEGIN
    -- Locks the row: two deliveries of the same event cannot both mark it
    SELECT * INTO v_payment
    FROM public.payments p
    WHERE p.stripe_payment_intent_id = p_payment_intent_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN 'unknown';
    END IF;
    IF v_payment.status = 'succeeded' THEN
        RETURN 'already_paid';
    END IF;
    IF public.enrolment_paid_at(v_payment.enrolment_request_id) IS NOT NULL THEN
        RETURN 'duplicate';
    END IF;

    UPDATE public.payments
    SET status = 'succeeded', paid_at = p_paid_at, amount_cents = p_amount_cents
    WHERE id = v_payment.id;
    RETURN 'marked';
END;
$$;

REVOKE ALL ON FUNCTION public.mark_payment_succeeded(text, integer, timestamptz)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_payment_succeeded(text, integer, timestamptz)
    TO service_role;
