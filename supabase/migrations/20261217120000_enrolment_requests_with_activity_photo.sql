-- #259: the enrolment request cards show the photo of the activity (C16).
-- Both lists also return the category and the photo of the activity: without
-- a photo, the app shows the image of the category (#258). Their results
-- change, so they are dropped and created again: my_enrolment_requests as in
-- 20261216120000_add_dates_to_my_enrolment_requests.sql (#257, with the dates
-- of the activity) and provider_enrolment_requests as in
-- 20261212120000_create_payments.sql, both plus the two columns.

DROP FUNCTION public.my_enrolment_requests(integer, integer);

CREATE FUNCTION public.my_enrolment_requests(
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    id uuid,
    activity_id uuid,
    activity_title text,
    activity_category text,
    activity_photo_path text,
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
        a.category,
        a.photo_path,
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

DROP FUNCTION public.provider_enrolment_requests(uuid, text, integer, integer);

-- Only what the provider needs: the first name and age of the profile, the
-- email of the family so the provider can contact them (team decision),
-- whether the enrolment is paid, and the activity with its photo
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
    activity_category text,
    activity_photo_path text,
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
        a.category,
        a.photo_path,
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
