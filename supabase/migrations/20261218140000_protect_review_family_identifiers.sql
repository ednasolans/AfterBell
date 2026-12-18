-- #198: reviews are displayed without identifying the author or family.
-- Keep the identifiers internal while preserving row visibility and ownership.
REVOKE SELECT ON TABLE public.activity_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, activity_id, rating, body, created_at, updated_at)
    ON TABLE public.activity_reviews TO authenticated;

-- Only answers whether this review belongs to the caller's family.
CREATE FUNCTION public.is_my_family_review(p_review_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.activity_reviews r
        WHERE r.id = p_review_id
          AND r.family_group_id = public.my_family_group_id()
    );
$$;

REVOKE ALL ON FUNCTION public.is_my_family_review(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_my_family_review(uuid) TO authenticated;

-- Both app queries remain SECURITY INVOKER, so the existing RLS policies
-- still determine which reviews and photos are visible.
CREATE OR REPLACE FUNCTION public.list_activity_reviews(
    p_activity_id uuid,
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    id uuid,
    rating smallint,
    body text,
    photo_paths text[],
    is_mine boolean,
    is_my_family boolean,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT
        r.id,
        r.rating,
        r.body,
        coalesce(
            (SELECT array_agg(p.storage_path ORDER BY p.position)
             FROM public.activity_review_photos p WHERE p.review_id = r.id),
            '{}'
        ),
        public.is_review_author(r.id),
        public.is_my_family_review(r.id),
        r.created_at,
        r.updated_at
    FROM public.activity_reviews r
    WHERE r.activity_id = p_activity_id
    ORDER BY r.created_at DESC, r.id
    LIMIT greatest(1, least(coalesce(p_limit, 20), 100))
    OFFSET greatest(0, coalesce(p_offset, 0));
$$;

CREATE OR REPLACE FUNCTION public.my_activity_review(p_activity_id uuid)
RETURNS TABLE (
    review_id uuid,
    rating smallint,
    body text,
    photo_paths text[],
    is_mine boolean,
    can_review boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT
        r.id,
        r.rating,
        r.body,
        CASE WHEN r.id IS NULL THEN NULL ELSE coalesce(
            (SELECT array_agg(p.storage_path ORDER BY p.position)
             FROM public.activity_review_photos p WHERE p.review_id = r.id),
            '{}'
        ) END,
        CASE WHEN r.id IS NULL THEN NULL ELSE public.is_review_author(r.id) END,
        r.id IS NULL AND public.has_accepted_enrolment(p_activity_id)
    FROM (SELECT 1) AS one
    LEFT JOIN public.activity_reviews r
        ON r.activity_id = p_activity_id
       AND public.is_my_family_review(r.id);
$$;
