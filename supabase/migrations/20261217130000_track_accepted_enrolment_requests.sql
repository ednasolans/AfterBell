-- #260: when a provider accepts a request, the family gets a push once and
-- sees a dot on Profile and on its Enrolments tab until it opens that tab.
--
-- What the family has been told and seen lives in its own table, not in
-- enrolment_requests: updating that table would move its updated_at (the
-- trigger enrolment_touch_updated_at), which says when the request changed.
--   notified_at  when the push was sent (or claimed with no device to send to)
--   seen_at      when the family opened the Enrolments tab
-- An accepted request without a row, or with seen_at NULL, is unseen.
-- Backend only: the app reads and writes it through the functions below.

CREATE TABLE public.enrolment_acceptance_notices (
    enrolment_request_id uuid PRIMARY KEY
        REFERENCES public.enrolment_requests(id) ON DELETE CASCADE,
    notified_at timestamptz,
    seen_at timestamptz
);

REVOKE ALL ON TABLE public.enrolment_acceptance_notices FROM PUBLIC, anon, authenticated;
ALTER TABLE public.enrolment_acceptance_notices ENABLE ROW LEVEL SECURITY;

-- Requests accepted before this feature are already known by their families:
-- no dot and no push for them.
INSERT INTO public.enrolment_acceptance_notices (enrolment_request_id, notified_at, seen_at)
SELECT id, now(), now()
FROM public.enrolment_requests
WHERE status = 'accepted';

-- How many accepted requests of the logged-in family it has not seen yet
CREATE FUNCTION public.unseen_enrolments_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT count(*)::integer
    FROM public.enrolment_requests er
    LEFT JOIN public.enrolment_acceptance_notices n ON n.enrolment_request_id = er.id
    WHERE er.customer_id = auth.uid()
      AND er.status = 'accepted'
      AND n.seen_at IS NULL;
$$;

-- The family opened its Enrolments tab: every accepted request is now seen
CREATE FUNCTION public.mark_enrolments_seen()
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
    INSERT INTO public.enrolment_acceptance_notices (enrolment_request_id, seen_at)
    SELECT er.id, now()
    FROM public.enrolment_requests er
    WHERE er.customer_id = auth.uid()
      AND er.status = 'accepted'
    ON CONFLICT (enrolment_request_id) DO UPDATE
        SET seen_at = now()
        WHERE public.enrolment_acceptance_notices.seen_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.unseen_enrolments_count() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_enrolments_seen() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unseen_enrolments_count() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_enrolments_seen() TO authenticated;

-- notify-enrolment-accepted (Edge Function, secret key): claims the push of an
-- accepted request of the provider's activity and returns where to send it.
-- Only the first call claims it (notified_at was NULL), so the family gets the
-- push once even if the provider's app calls it twice. Nothing is returned
-- when the request is not accepted, not of this provider, or already notified.
-- language is the one the family chose in the app (preferred_language, #163).
-- SECURITY DEFINER only to read it from auth.users, like notification_recipients.
CREATE FUNCTION public.claim_enrolment_acceptance_notification(
    p_request_id uuid,
    p_provider_id uuid
)
RETURNS TABLE (token text, language text, activity_title text)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
    WITH claimed AS (
        INSERT INTO public.enrolment_acceptance_notices AS n (enrolment_request_id, notified_at)
        SELECT er.id, now()
        FROM public.enrolment_requests er
        JOIN public.activities a ON a.id = er.activity_id
        WHERE er.id = p_request_id
          AND er.status = 'accepted'
          AND a.provider_id = p_provider_id
        ON CONFLICT (enrolment_request_id) DO UPDATE
            SET notified_at = now()
            WHERE n.notified_at IS NULL
        RETURNING n.enrolment_request_id
    )
    SELECT t.token, u.raw_user_meta_data ->> 'preferred_language', a.title
    FROM claimed c
    JOIN public.enrolment_requests er ON er.id = c.enrolment_request_id
    JOIN public.activities a ON a.id = er.activity_id
    JOIN public.push_tokens t ON t.account_id = er.customer_id
    JOIN auth.users u ON u.id = er.customer_id
    ORDER BY t.token;
$$;

REVOKE ALL ON FUNCTION public.claim_enrolment_acceptance_notification(uuid, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_enrolment_acceptance_notification(uuid, uuid)
TO service_role;
