-- #257: the Enrolments tab of the profile shows the dates of each activity and
-- marks an enrolment as expired when the activity has ended, so the list of
-- the family's requests also returns the start and end dates of the activity.
-- Whole-year activities have no dates: both are NULL.
-- The columns returned change, so the function is dropped and created again.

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
    activity_start_date date,
    activity_end_date date,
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
        a.start_date,
        a.end_date,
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

REVOKE ALL ON FUNCTION public.my_enrolment_requests(integer, integer)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_enrolment_requests(integer, integer) TO authenticated;
