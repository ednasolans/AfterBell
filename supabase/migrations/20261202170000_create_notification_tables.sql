-- #158 (C1.2): tables for the smart notifications of new activities (C1).
--   push_tokens       Expo push tokens of the customers' devices.
--   search_interests  Categories a customer has searched for (C1.3 writes them;
--                     notify-new-activity (C1.4) and ai-recommendations (C6.1) read them).
--   notification_log  Notifications sent; enforces 1 per customer per day and
--                     never twice for the same activity.
-- Notifications are for customer accounts only. The app writes tokens and
-- interests only through the functions below, which take the user from the
-- session; notify-new-activity reads and writes with the secret key.
-- No family profile data is stored here: notifications are per account.

-- ============================================================
-- 1. PUSH TOKENS
-- ============================================================

CREATE TABLE public.push_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid NOT NULL DEFAULT auth.uid()
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    -- One row per device: a token that signs in with another account moves to it
    token text NOT NULL UNIQUE
        CHECK (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$'),
    platform text NOT NULL CHECK (platform IN ('ios', 'android')),
    created_at timestamptz NOT NULL DEFAULT now(),
    -- Updated every time the app registers the token again
    last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_tokens_account_id_idx ON public.push_tokens(account_id);

-- The app reads its tokens and deletes them (log out, opt-out). It writes them
-- only with register_push_token().
REVOKE ALL ON TABLE public.push_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.push_tokens TO authenticated;

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read own push tokens" ON public.push_tokens
    FOR SELECT TO authenticated
    USING (account_id = (SELECT auth.uid()));
CREATE POLICY "Owners delete own push tokens" ON public.push_tokens
    FOR DELETE TO authenticated
    USING (account_id = (SELECT auth.uid()));

-- Maximum devices per account; the oldest token is dropped beyond it
-- (a reinstalled app gets a new token and the old one is never used again).
CREATE FUNCTION public.register_push_token(p_token text, p_platform text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user uuid := auth.uid();
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
    END IF;
    IF public.is_company() THEN
        RAISE EXCEPTION 'Only customer accounts receive notifications' USING ERRCODE = '42501';
    END IF;

    -- SECURITY DEFINER so that a token of another account (same phone, new
    -- login) can move to the caller; the CHECK constraints still validate it.
    INSERT INTO public.push_tokens (account_id, token, platform)
    VALUES (v_user, p_token, p_platform)
    ON CONFLICT (token) DO UPDATE
        SET account_id = EXCLUDED.account_id,
            platform = EXCLUDED.platform,
            last_seen_at = now();

    DELETE FROM public.push_tokens
    WHERE account_id = v_user
      AND id NOT IN (
          SELECT id FROM public.push_tokens
          WHERE account_id = v_user
          ORDER BY last_seen_at DESC, id
          LIMIT 5
      );
END;
$$;

REVOKE ALL ON FUNCTION public.register_push_token(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_push_token(text, text) TO authenticated;

-- ============================================================
-- 2. SEARCH INTERESTS
-- ============================================================

-- Only the category: never the search text, a family profile or a location.
CREATE TABLE public.search_interests (
    account_id uuid NOT NULL DEFAULT auth.uid()
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    category text NOT NULL
        REFERENCES public.categories(name) ON UPDATE RESTRICT ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_searched_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, category)
);

-- notify-new-activity looks for the customers interested in a category
CREATE INDEX search_interests_category_idx ON public.search_interests(category);

-- The app reads its interests and deletes them (preferences screen, C1.6).
-- It writes them only with save_search_interest().
REVOKE ALL ON TABLE public.search_interests FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.search_interests TO authenticated;

ALTER TABLE public.search_interests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read own search interests" ON public.search_interests
    FOR SELECT TO authenticated
    USING (account_id = (SELECT auth.uid()));
CREATE POLICY "Owners delete own search interests" ON public.search_interests
    FOR DELETE TO authenticated
    USING (account_id = (SELECT auth.uid()));

-- Saves (or refreshes) a searched category and keeps the 20 most recent, so
-- the list stays small for the notifications and the LLM prompt of C6.1.
-- SECURITY DEFINER so that the date is always the server's and the app does
-- not need INSERT or UPDATE privileges.
CREATE FUNCTION public.save_search_interest(p_category text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user uuid := auth.uid();
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
    END IF;
    IF public.is_company() THEN
        RAISE EXCEPTION 'Only customer accounts save search interests' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.search_interests (account_id, category)
    VALUES (v_user, p_category)
    ON CONFLICT (account_id, category) DO UPDATE
        SET last_searched_at = now();

    DELETE FROM public.search_interests
    WHERE account_id = v_user
      AND category NOT IN (
          SELECT category FROM public.search_interests
          WHERE account_id = v_user
          ORDER BY last_searched_at DESC, category
          LIMIT 20
      );
END;
$$;

REVOKE ALL ON FUNCTION public.save_search_interest(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_search_interest(text) TO authenticated;

-- ============================================================
-- 3. NOTIFICATION LOG
-- ============================================================

CREATE TABLE public.notification_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid NOT NULL
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    activity_id uuid NOT NULL
        REFERENCES public.activities(id) ON DELETE CASCADE,
    title text NOT NULL
        CHECK (btrim(title) <> '' AND char_length(title) <= 100),
    body text NOT NULL
        CHECK (btrim(body) <> '' AND char_length(body) <= 300),
    -- 'template' when the LLM failed or NOTIFICATIONS_AI_ENABLED=false
    source text NOT NULL CHECK (source IN ('ai', 'template')),
    -- Local day (the app is used in Catalonia), so the limit resets at midnight
    sent_on date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Madrid')::date,
    sent_at timestamptz NOT NULL DEFAULT now(),
    -- At most one notification per customer per day. notify-new-activity
    -- inserts the row before sending: if two activities are published at the
    -- same time, only one insert wins.
    CONSTRAINT notification_log_one_per_day UNIQUE (account_id, sent_on),
    -- Never the same activity twice to the same customer
    CONSTRAINT notification_log_once_per_activity UNIQUE (account_id, activity_id)
);

CREATE INDEX notification_log_activity_id_idx ON public.notification_log(activity_id);

-- Backend only (secret key), like search_summary_requests: no app feature
-- reads it, and RLS without policies denies everything to app users.
REVOKE ALL ON TABLE public.notification_log FROM PUBLIC, anon, authenticated;

ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;