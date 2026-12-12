-- #176: payments of accepted enrolments (C4), with Stripe in test mode.
-- A family pays one period of the activity (for example, the first month).
-- Only the Edge Functions write here (create-payment-intent and
-- stripe-webhook, with the service role): an enrolment is paid only when the
-- webhook has verified the Stripe signature, never because the app says so.
-- The payment status of an enrolment is not stored on the enrolment: it is
-- paid when it has a succeeded payment.

-- ============================================================
-- 1. PAYMENTS
-- ============================================================

CREATE TABLE public.payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- The payments go with the enrolment; Stripe keeps its own record
    enrolment_request_id uuid NOT NULL
        REFERENCES public.enrolment_requests(id) ON DELETE CASCADE,
    -- In cents, taken from the activity when the payment is created.
    -- 50 cents is the minimum that Stripe accepts in euros.
    amount_cents integer NOT NULL CHECK (amount_cents >= 50),
    currency text NOT NULL DEFAULT 'eur' CHECK (currency = 'eur'),
    -- The period of the price that is paid (one period)
    price_period text NOT NULL CHECK (
        price_period IN ('per_hour', 'per_day', 'per_week', 'per_month', 'per_term', 'per_year')
    ),
    stripe_payment_intent_id text NOT NULL UNIQUE,
    -- pending: created, not paid yet (a declined card leaves it pending, and
    -- Stripe lets the family try again with the same PaymentIntent).
    -- succeeded: confirmed by the webhook.
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded')),
    paid_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT payments_paid_at_when_succeeded
        CHECK ((status = 'succeeded') = (paid_at IS NOT NULL))
);

-- At most one payment in progress and one succeeded payment per enrolment:
-- paying twice is impossible, and a second tap reuses the open PaymentIntent
CREATE UNIQUE INDEX payments_one_pending_per_enrolment
    ON public.payments(enrolment_request_id) WHERE status = 'pending';
CREATE UNIQUE INDEX payments_one_succeeded_per_enrolment
    ON public.payments(enrolment_request_id) WHERE status = 'succeeded';

CREATE TRIGGER payments_touch_updated_at BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- The family that made the request and the provider of the activity can read
-- its payments
CREATE POLICY "Customer or provider reads payments" ON public.payments
    FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1
        FROM public.enrolment_requests er
        JOIN public.activities a ON a.id = er.activity_id
        WHERE er.id = enrolment_request_id
          AND (er.customer_id = (SELECT auth.uid()) OR a.provider_id = (SELECT auth.uid()))
    ));

-- Nobody writes from the app: only the Edge Functions, with the service role
REVOKE ALL ON public.payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.payments TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payments TO service_role;

-- ============================================================
-- 2. PAYMENT STATUS OF AN ENROLMENT
-- ============================================================

-- When the enrolment was paid, or NULL if it is not paid
CREATE FUNCTION public.enrolment_paid_at(p_request_id uuid)
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p.paid_at
    FROM public.payments p
    WHERE p.enrolment_request_id = p_request_id AND p.status = 'succeeded';
$$;

REVOKE ALL ON FUNCTION public.enrolment_paid_at(uuid) FROM PUBLIC, anon, authenticated;

-- A paid enrolment cannot be cancelled from the app (team decision): the
-- family talks to the provider, and refunds are future work
CREATE OR REPLACE FUNCTION public.cancel_enrolment_request(p_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_customer uuid;
    v_activity_id uuid;
BEGIN
    SELECT er.customer_id, er.activity_id INTO v_customer, v_activity_id
    FROM public.enrolment_requests er WHERE er.id = p_request_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_customer IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Not the requesting customer' USING ERRCODE = '42501';
    END IF;

    -- Same lock as accepting, so the released place is counted consistently
    PERFORM 1 FROM public.activities a WHERE a.id = v_activity_id FOR UPDATE;

    IF public.enrolment_paid_at(p_request_id) IS NOT NULL THEN
        RAISE EXCEPTION 'A paid enrolment cannot be cancelled' USING ERRCODE = '23514';
    END IF;

    UPDATE public.enrolment_requests SET status = 'cancelled'
    WHERE id = p_request_id AND status IN ('pending', 'accepted');
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Only pending or accepted requests can be cancelled'
            USING ERRCODE = '23514';
    END IF;
END;
$$;

-- ============================================================
-- 3. THE LISTS WITH THE PAYMENT STATUS
-- ============================================================

-- Their results change, so they are dropped and created again

-- The family also gets the price of the activity, to show how much it pays
DROP FUNCTION public.my_enrolment_requests(integer, integer);

CREATE FUNCTION public.my_enrolment_requests(
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    id uuid,
    activity_id uuid,
    activity_title text,
    activity_available boolean,
    activity_price numeric,
    activity_price_period text,
    family_profile_id uuid,
    family_profile_name text,
    message text,
    status text,
    paid_at timestamptz,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        er.id,
        er.activity_id,
        a.title,
        a.status = 'published' AND (a.end_date IS NULL OR a.end_date >= current_date),
        a.price,
        a.price_period,
        er.family_profile_id,
        fp.first_name,
        er.message,
        er.status,
        public.enrolment_paid_at(er.id),
        er.created_at,
        er.updated_at
    FROM public.enrolment_requests er
    JOIN public.activities a ON a.id = er.activity_id
    JOIN public.family_profiles fp ON fp.id = er.family_profile_id
    WHERE er.customer_id = auth.uid()
    ORDER BY er.created_at DESC, er.id
    LIMIT greatest(1, least(coalesce(p_limit, 20), 100))
    OFFSET greatest(0, coalesce(p_offset, 0));
$$;

DROP FUNCTION public.provider_enrolment_requests(uuid, text, integer, integer);

-- Only what the provider needs: the first name and age of the profile, the
-- email of the family so the provider can contact them (team decision), and
-- whether the enrolment is paid
CREATE FUNCTION public.provider_enrolment_requests(
    p_activity_id uuid DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    id uuid,
    activity_id uuid,
    activity_title text,
    family_profile_name text,
    family_profile_age integer,
    customer_email text,
    message text,
    status text,
    paid_at timestamptz,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        er.id,
        er.activity_id,
        a.title,
        fp.first_name,
        extract(year FROM age(current_date, fp.date_of_birth))::integer,
        ac.email,
        er.message,
        er.status,
        public.enrolment_paid_at(er.id),
        er.created_at,
        er.updated_at
    FROM public.enrolment_requests er
    JOIN public.activities a ON a.id = er.activity_id
    JOIN public.family_profiles fp ON fp.id = er.family_profile_id
    JOIN public.accounts ac ON ac.id = er.customer_id
    WHERE a.provider_id = auth.uid()
      AND (p_activity_id IS NULL OR er.activity_id = p_activity_id)
      AND (p_status IS NULL OR er.status = p_status)
    ORDER BY er.status = 'pending' DESC, er.created_at DESC, er.id
    LIMIT greatest(1, least(coalesce(p_limit, 20), 100))
    OFFSET greatest(0, coalesce(p_offset, 0));
$$;

REVOKE ALL ON FUNCTION public.my_enrolment_requests(integer, integer)
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.provider_enrolment_requests(uuid, text, integer, integer)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_enrolment_requests(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.provider_enrolment_requests(uuid, text, integer, integer)
TO authenticated;
