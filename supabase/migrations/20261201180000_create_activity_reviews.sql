-- #206: reviews of activities, with up to three photos (C10).
-- A family accepted in an activity can rate it once, with an optional text.
-- Only the account that wrote the review can change or delete it; the
-- provider cannot. Reviews are shown without the name of the author (team
-- decision), and the photos are in a public bucket.

-- ============================================================
-- 1. HELPERS
-- ============================================================

-- The family group of the logged-in customer, or NULL
CREATE FUNCTION public.my_family_group_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT m.family_group_id
    FROM public.family_group_members m
    JOIN public.accounts a ON a.id = m.account_id
    WHERE m.account_id = auth.uid() AND a.account_type = 'customer';
$$;

-- Whether a profile of the logged-in customer's family has an accepted
-- request for the activity now (team decision: a cancelled request does not
-- count, even if it was accepted before)
CREATE FUNCTION public.has_accepted_enrolment(p_activity_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.enrolment_requests er
        JOIN public.family_profiles fp ON fp.id = er.family_profile_id
        WHERE er.activity_id = p_activity_id
          AND er.status = 'accepted'
          AND fp.family_group_id = public.my_family_group_id()
    );
$$;

-- ============================================================
-- 2. REVIEWS
-- ============================================================

CREATE TABLE public.activity_reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
    author_id uuid NOT NULL DEFAULT auth.uid()
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    -- Set by a trigger: one review per family and activity
    family_group_id uuid NOT NULL
        REFERENCES public.family_groups(id) ON DELETE CASCADE,
    rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body text CHECK (
        body IS NULL OR (body = btrim(body) AND char_length(body) BETWEEN 1 AND 1000)
    ),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT activity_reviews_one_per_family UNIQUE (activity_id, family_group_id)
);
CREATE INDEX activity_reviews_by_author_idx ON public.activity_reviews(author_id);
CREATE INDEX activity_reviews_by_family_idx ON public.activity_reviews(family_group_id);

CREATE TRIGGER activity_reviews_touch_updated_at BEFORE UPDATE ON public.activity_reviews
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Fills the family and gives a clear message for each rule. RLS checks the
-- same rules again.
CREATE FUNCTION public.prepare_activity_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    NEW.family_group_id := public.my_family_group_id();
    IF NEW.family_group_id IS NULL THEN
        RAISE EXCEPTION 'Only families can review activities' USING ERRCODE = '42501';
    END IF;
    IF NOT public.has_accepted_enrolment(NEW.activity_id) THEN
        RAISE EXCEPTION 'Only families accepted in this activity can review it'
            USING ERRCODE = '42501';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.activity_reviews r
        WHERE r.activity_id = NEW.activity_id AND r.family_group_id = NEW.family_group_id
    ) THEN
        RAISE EXCEPTION 'Your family has already reviewed this activity'
            USING ERRCODE = '23505';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER activity_reviews_prepare BEFORE INSERT ON public.activity_reviews
    FOR EACH ROW EXECUTE FUNCTION public.prepare_activity_review();

ALTER TABLE public.activity_reviews ENABLE ROW LEVEL SECURITY;
-- Anyone logged in who can see the activity (published, or its own provider).
-- The author always sees their review, so they can still delete it after the
-- activity is unpublished.
CREATE POLICY "Read reviews of visible activities" ON public.activity_reviews
    FOR SELECT TO authenticated
    USING (
        author_id = (SELECT auth.uid())
        OR EXISTS (SELECT 1 FROM public.activities a WHERE a.id = activity_id)
    );
CREATE POLICY "Accepted families write reviews" ON public.activity_reviews
    FOR INSERT TO authenticated
    WITH CHECK (
        author_id = (SELECT auth.uid())
        AND family_group_id = public.my_family_group_id()
        AND public.has_accepted_enrolment(activity_id)
    );
CREATE POLICY "Authors edit their reviews" ON public.activity_reviews
    FOR UPDATE TO authenticated
    USING (author_id = (SELECT auth.uid()))
    WITH CHECK (author_id = (SELECT auth.uid()));
CREATE POLICY "Authors delete their reviews" ON public.activity_reviews
    FOR DELETE TO authenticated
    USING (author_id = (SELECT auth.uid()));

-- The app sends the activity, the rating and the text; the author, the family
-- and the dates are always set by the database
REVOKE ALL ON public.activity_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.activity_reviews TO authenticated;
GRANT INSERT (activity_id, rating, body) ON public.activity_reviews TO authenticated;
GRANT UPDATE (rating, body) ON public.activity_reviews TO authenticated;

-- ============================================================
-- 3. PHOTOS
-- ============================================================

-- The files are in the review-photos bucket, under the id of their review:
-- <review_id>/<file name>
CREATE TABLE public.activity_review_photos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id uuid NOT NULL REFERENCES public.activity_reviews(id) ON DELETE CASCADE,
    storage_path text NOT NULL UNIQUE,
    -- Up to three photos per review, in order
    position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT activity_review_photos_one_per_position UNIQUE (review_id, position),
    CONSTRAINT activity_review_photos_in_review_folder CHECK (
        storage_path LIKE review_id::text || '/%' AND char_length(storage_path) <= 200
    )
);

-- Whether the logged-in account wrote the review
CREATE FUNCTION public.is_review_author(p_review_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.activity_reviews r
        WHERE r.id = p_review_id AND r.author_id = auth.uid()
    );
$$;

ALTER TABLE public.activity_review_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read photos of visible reviews" ON public.activity_review_photos
    FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.activity_reviews r WHERE r.id = review_id));
CREATE POLICY "Authors add photos" ON public.activity_review_photos
    FOR INSERT TO authenticated
    WITH CHECK (public.is_review_author(review_id));
CREATE POLICY "Authors delete photos" ON public.activity_review_photos
    FOR DELETE TO authenticated
    USING (public.is_review_author(review_id));

REVOKE ALL ON public.activity_review_photos FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.activity_review_photos TO authenticated;
GRANT INSERT (review_id, storage_path, position) ON public.activity_review_photos TO authenticated;

-- ============================================================
-- 4. STORAGE
-- ============================================================

-- Public bucket (team decision): the app shows the photos with getPublicUrl.
-- Images only, 5 MB at most.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('review-photos', 'review-photos', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp']);

-- Whether a file goes in the folder of a review written by the logged-in
-- account. A folder that is not a review id is simply refused.
CREATE FUNCTION public.is_my_review_folder(p_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_folder text := split_part(p_name, '/', 1);
BEGIN
    IF v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        RETURN false;
    END IF;
    RETURN public.is_review_author(v_folder::uuid);
END;
$$;

-- The files are public anyway; the Storage API also needs to read a file
-- before removing it
CREATE POLICY "Logged-in users read review photos" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'review-photos');
CREATE POLICY "Review authors upload photos" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'review-photos' AND public.is_my_review_folder(name));
CREATE POLICY "Review authors delete photos" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'review-photos' AND public.is_my_review_folder(name));

-- ============================================================
-- 5. FUNCTIONS FOR THE APP
-- ============================================================

-- The reviews of an activity, newest first, without the author (team
-- decision). They run with the permissions of the caller, so RLS decides
-- what can be read.
CREATE FUNCTION public.list_activity_reviews(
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
        r.author_id = auth.uid(),
        r.family_group_id IS NOT DISTINCT FROM public.my_family_group_id(),
        r.created_at,
        r.updated_at
    FROM public.activity_reviews r
    WHERE r.activity_id = p_activity_id
    ORDER BY r.created_at DESC, r.id
    LIMIT greatest(1, least(coalesce(p_limit, 20), 100))
    OFFSET greatest(0, coalesce(p_offset, 0));
$$;

-- Average rating and number of reviews of several activities, for the cards.
-- Activities without reviews are not returned.
CREATE FUNCTION public.activity_ratings(p_activity_ids uuid[])
RETURNS TABLE (activity_id uuid, average_rating numeric, review_count integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT r.activity_id, round(avg(r.rating), 1), count(*)::integer
    FROM public.activity_reviews r
    WHERE r.activity_id = ANY (p_activity_ids)
    GROUP BY r.activity_id;
$$;

-- The review of the logged-in family for an activity, if there is one, and
-- whether the family can write one. Always one row, so the form knows whether
-- to create, edit or show nothing.
CREATE FUNCTION public.my_activity_review(p_activity_id uuid)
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
        r.author_id = auth.uid(),
        r.id IS NULL AND public.has_accepted_enrolment(p_activity_id)
    FROM (SELECT 1) AS one
    LEFT JOIN public.activity_reviews r
        ON r.activity_id = p_activity_id
       AND r.family_group_id = public.my_family_group_id();
$$;

REVOKE ALL ON FUNCTION public.my_family_group_id() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_accepted_enrolment(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_activity_review() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_review_author(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_my_review_folder(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_activity_reviews(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.activity_ratings(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.my_activity_review(uuid) FROM PUBLIC, anon, authenticated;
-- The policies and functions above call the helpers as the logged-in user
GRANT EXECUTE ON FUNCTION public.my_family_group_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_accepted_enrolment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_review_author(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_my_review_folder(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_activity_reviews(uuid, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activity_ratings(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_activity_review(uuid) TO authenticated;
