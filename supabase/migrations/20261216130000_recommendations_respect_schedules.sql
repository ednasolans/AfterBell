-- #264: recommendations that respect the family's schedules.
--
-- An activity whose weekly schedule overlaps an active enrolment (pending or
-- accepted) of the family is not dropped but ranked last, and marked with
-- schedule_conflict so the callers can keep it there. Rules only, no AI: the
-- AI reorder (#190) works on top of this list.
--
-- Two activities overlap when one slot of each is on the same day with
-- overlapping times (touching ends, 17:00-18:00 and 18:00-19:00, do not), and
-- their dates overlap (an empty date is open-ended). An enrolment in the very
-- activity that is recommended is not a conflict, and finished activities do
-- not take time any more. Activities without weekly slots (some events and
-- temporary activities) cannot be compared by hour and never conflict.
--
-- It sees the enrolments of the caller (RLS: customer_id = auth.uid()) for the
-- profiles of the family.
--
-- A new column changes the return type: the function is dropped and created
-- again, so there are never two versions with different orders.
DROP FUNCTION public.recommend_activities(integer, integer, uuid);

CREATE FUNCTION public.recommend_activities(
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0,
    p_profile_id uuid DEFAULT NULL
)
RETURNS TABLE (
    activity_id uuid,
    matched_profiles jsonb,
    matched_count integer,
    distance_meters double precision,
    schedule_conflict boolean
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_group uuid;
    v_city text;
    v_location extensions.geography;
BEGIN
    SELECT m.family_group_id INTO v_group
    FROM public.family_group_members m
    WHERE m.account_id = auth.uid();
    IF v_group IS NULL THEN
        RAISE EXCEPTION 'recommendations_not_a_customer' USING ERRCODE = '42501';
    END IF;

    SELECT nullif(lower(btrim(g.city)), ''), g.location INTO v_city, v_location
    FROM public.family_groups g
    WHERE g.id = v_group;
    IF v_city IS NULL THEN
        RAISE EXCEPTION 'recommendations_no_city' USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.family_profiles fp WHERE fp.family_group_id = v_group) THEN
        RAISE EXCEPTION 'recommendations_no_profiles' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.family_profiles fp
        WHERE fp.family_group_id = v_group
          AND fp.date_of_birth IS NOT NULL AND cardinality(fp.interests) > 0
    ) THEN
        RAISE EXCEPTION 'recommendations_incomplete_profiles' USING ERRCODE = '22023';
    END IF;

    RETURN QUERY
    WITH profiles AS (
        SELECT fp.id AS profile_id, fp.first_name, fp.interests,
               ARRAY[public.age_bracket(extract(year FROM age(current_date, fp.date_of_birth))::integer),
                     'all_publics'] AS age_ranges
        FROM public.family_profiles fp
        WHERE fp.family_group_id = v_group
          AND fp.date_of_birth IS NOT NULL AND cardinality(fp.interests) > 0
    ),
    -- The weekly slots the family is already busy with
    busy AS (
        SELECT er.activity_id AS busy_activity, ea.start_date, ea.end_date,
               s.day, s."startTime"::time AS start_time, s."endTime"::time AS end_time
        FROM public.enrolment_requests er
        JOIN public.family_profiles fp
          ON fp.id = er.family_profile_id AND fp.family_group_id = v_group
        JOIN public.activities ea ON ea.id = er.activity_id
        CROSS JOIN LATERAL jsonb_to_recordset(coalesce(ea.schedule, '[]'::jsonb))
            AS s(day text, "startTime" text, "endTime" text)
        WHERE er.status IN ('pending', 'accepted')
          AND (ea.end_date IS NULL OR ea.end_date >= current_date)
    ),
    matches AS (
        SELECT a.id AS match_activity, a.created_at AS match_created_at,
               p.profile_id AS match_profile, p.first_name AS match_name,
               extensions.ST_Distance(ad.location, v_location) AS match_distance,
               EXISTS (
                   SELECT 1
                   FROM busy b
                   CROSS JOIN LATERAL jsonb_to_recordset(coalesce(a.schedule, '[]'::jsonb))
                       AS c(day text, "startTime" text, "endTime" text)
                   WHERE b.busy_activity <> a.id
                     AND b.day = c.day
                     AND b.start_time < c."endTime"::time
                     AND c."startTime"::time < b.end_time
                     AND coalesce(a.start_date, '-infinity'::date) <= coalesce(b.end_date, 'infinity'::date)
                     AND coalesce(b.start_date, '-infinity'::date) <= coalesce(a.end_date, 'infinity'::date)
               ) AS match_conflict
        FROM public.activities a
        JOIN public.addresses ad ON ad.id = a.address_id
        JOIN profiles p ON a.category = ANY (p.interests) AND a.target_age_ranges && p.age_ranges
        WHERE a.status = 'published'
          AND (a.end_date IS NULL OR a.end_date >= current_date)
          AND lower(ad.city) = v_city
          AND a.provider_id IN (SELECT pp.provider_id FROM public.public_approved_provider_profiles() pp)
    )
    SELECT m.match_activity,
           jsonb_agg(jsonb_build_object('id', m.match_profile, 'first_name', m.match_name)
                     ORDER BY m.match_name, m.match_profile),
           count(*)::integer,
           min(m.match_distance),
           bool_or(m.match_conflict)
    FROM matches m
    GROUP BY m.match_activity, m.match_created_at
    ORDER BY bool_or(m.match_conflict) ASC,
             count(*) DESC,
             coalesce(bool_or(m.match_profile = p_profile_id), false) DESC,
             min(m.match_distance) ASC NULLS LAST, m.match_created_at DESC, m.match_activity
    LIMIT greatest(1, least(coalesce(p_limit, 20), 50))
    OFFSET greatest(0, coalesce(p_offset, 0));
END;
$$;

REVOKE ALL ON FUNCTION public.recommend_activities(integer, integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recommend_activities(integer, integer, uuid) TO authenticated;
