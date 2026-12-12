-- #190 (C6.1): cache and rate limit of ai-recommendations.
--   ai_recommendation_cache     The reordered list of one customer: only the
--                               ids of the activities and the reasons. It is
--                               per user (and deleted with the account,
--                               ON DELETE CASCADE) because it is derived from
--                               the data of a family, unlike the shared
--                               search_summary_cache.
--   ai_recommendation_requests  One row per LLM call, for the limit per user.
-- Only the Edge Function (service role) reads or writes them: a user who could
-- write the cache could show fake reasons to a family.

CREATE TABLE public.ai_recommendation_cache (
    cache_key text PRIMARY KEY CHECK (char_length(cache_key) <= 200),
    user_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
    result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL CHECK (expires_at > created_at)
);
-- The cascade of the account uses it
CREATE INDEX ai_recommendation_cache_user_idx ON public.ai_recommendation_cache(user_id);
CREATE INDEX ai_recommendation_cache_expiry_idx ON public.ai_recommendation_cache(expires_at);
REVOKE ALL ON TABLE public.ai_recommendation_cache FROM PUBLIC, anon, authenticated;
ALTER TABLE public.ai_recommendation_cache ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ai_recommendation_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
    requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_recommendation_requests_user_time_idx
    ON public.ai_recommendation_requests(user_id, requested_at);
REVOKE ALL ON TABLE public.ai_recommendation_requests FROM PUBLIC, anon, authenticated;
ALTER TABLE public.ai_recommendation_requests ENABLE ROW LEVEL SECURITY;

-- Counts an LLM call; false when the user is over the limit
CREATE FUNCTION public.register_ai_recommendation_request(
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
    FROM public.ai_recommendation_requests
    WHERE user_id = p_user_id
      AND requested_at > now() - make_interval(mins => p_window_minutes);
    IF v_count >= p_max_requests THEN
        RETURN false;
    END IF;
    INSERT INTO public.ai_recommendation_requests (user_id) VALUES (p_user_id);
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.register_ai_recommendation_request(uuid, integer, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_ai_recommendation_request(uuid, integer, integer)
    TO service_role;
