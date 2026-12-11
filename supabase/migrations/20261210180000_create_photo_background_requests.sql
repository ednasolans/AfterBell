-- #188 (C5.7): rate limit of remove-photo-background.
--   photo_background_requests  One row per call to rembg, for the limit per user.
-- Its own table, so removing backgrounds never uses up the AI listing limit (#187).
-- Only the Edge Function (service role) reads or writes it.

CREATE TABLE public.photo_background_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
    requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX photo_background_requests_user_time_idx
    ON public.photo_background_requests(user_id, requested_at);
REVOKE ALL ON TABLE public.photo_background_requests FROM PUBLIC, anon, authenticated;
ALTER TABLE public.photo_background_requests ENABLE ROW LEVEL SECURITY;

-- Counts a call to rembg; false when the user is over the limit
CREATE FUNCTION public.register_photo_background_request(
    p_user_id uuid, p_max_requests integer, p_window_minutes integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_count bigint;
BEGIN
    IF p_max_requests NOT BETWEEN 1 AND 1000 OR p_window_minutes NOT BETWEEN 1 AND 1440 THEN
        RAISE EXCEPTION 'Invalid rate-limit settings' USING ERRCODE = '22023';
    END IF;
    -- Locks the account, so two calls at once cannot both pass the limit
    PERFORM 1 FROM public.accounts WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    SELECT count(*) INTO v_count
    FROM public.photo_background_requests
    WHERE user_id = p_user_id
      AND requested_at > now() - make_interval(mins => p_window_minutes);
    IF v_count >= p_max_requests THEN
        RETURN false;
    END IF;
    INSERT INTO public.photo_background_requests (user_id) VALUES (p_user_id);
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.register_photo_background_request(uuid, integer, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_photo_background_request(uuid, integer, integer)
    TO service_role;
