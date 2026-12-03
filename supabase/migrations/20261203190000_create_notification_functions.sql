-- #160 (C1.4): functions of notify-new-activity, the Edge Function that tells
-- families about a new activity of a category they searched for.
-- Backend only (secret key): the app never calls them.
--   notification_recipients()  who should receive the notification
--   claim_notifications()      saves one notification_log row per family before
--                              sending; the rows that already exist (1 per day,
--                              never the same activity twice) are skipped
-- They return account ids, push tokens and the language of the app (C2):
-- no family profile data.

-- Families with an interest in the category of a published activity, with
-- their push tokens. A family with a city only gets activities of that city;
-- a family without a city gets them all. Families that already got a
-- notification today, or one for this activity, are left out.
-- language is the one the customer chose in the app (preferred_language in
-- the user metadata, #163), or NULL. SECURITY DEFINER only to read it from
-- auth.users, which the service role cannot read.
CREATE FUNCTION public.notification_recipients(p_activity_id uuid)
RETURNS TABLE (account_id uuid, token text, language text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT t.account_id, t.token, u.raw_user_meta_data ->> 'preferred_language'
    FROM public.activities a
    JOIN public.addresses ad ON ad.id = a.address_id
    JOIN public.search_interests si ON si.category = a.category
    JOIN public.push_tokens t ON t.account_id = si.account_id
    JOIN auth.users u ON u.id = si.account_id
    LEFT JOIN public.family_group_members m ON m.account_id = si.account_id
    LEFT JOIN public.family_groups g ON g.id = m.family_group_id
    WHERE a.id = p_activity_id
      AND a.status = 'published'
      AND (g.city IS NULL OR lower(btrim(g.city)) = lower(btrim(ad.city)))
      AND NOT EXISTS (
          SELECT 1 FROM public.notification_log l
          WHERE l.account_id = si.account_id
            AND (l.activity_id = a.id
                 OR l.sent_on = (now() AT TIME ZONE 'Europe/Madrid')::date)
      )
    ORDER BY t.account_id, t.token;
$$;

REVOKE ALL ON FUNCTION public.notification_recipients(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notification_recipients(uuid) TO service_role;

-- Saves the notification of each family and returns the families that can
-- receive it. ON CONFLICT DO NOTHING covers both unique constraints of
-- notification_log, so two activities published at the same time never send
-- two notifications to the same family on the same day.
CREATE FUNCTION public.claim_notifications(
    p_activity_id uuid,
    p_account_ids uuid[],
    p_title text,
    p_body text,
    p_source text
)
RETURNS SETOF uuid
LANGUAGE sql
VOLATILE
SET search_path = ''
AS $$
    INSERT INTO public.notification_log (account_id, activity_id, title, body, source)
    SELECT DISTINCT ids.account_id, p_activity_id, p_title, p_body, p_source
    FROM unnest(p_account_ids) AS ids(account_id)
    ON CONFLICT DO NOTHING
    RETURNING account_id;
$$;

REVOKE ALL ON FUNCTION public.claim_notifications(uuid, uuid[], text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notifications(uuid, uuid[], text, text, text) TO service_role;