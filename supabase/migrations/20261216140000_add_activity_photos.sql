-- #258: each activity can have one photo, chosen by its provider (C16).
-- Photos live in the public Storage bucket activity-photos, in a folder per
-- provider; the activity stores its path. Without a photo, the app shows the
-- image of the category.

-- ============================================================
-- 1. PHOTO PATH
-- ============================================================

-- True when the path is a file of the provider's folder
-- (<provider_id>/<name>.<jpg|jpeg|png|webp>). It does not check that the file
-- exists: an activity with a broken path only shows a missing image.
CREATE FUNCTION public.is_valid_activity_photo(p_path text, p_provider_id uuid)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT p_path ~ ('^' || p_provider_id::text || '/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png|webp)$');
$$;

REVOKE ALL ON FUNCTION public.is_valid_activity_photo(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_activity_photo(text, uuid) TO authenticated;

ALTER TABLE public.activities ADD COLUMN photo_path text
    CONSTRAINT activities_photo_path_valid CHECK (
        photo_path IS NULL OR public.is_valid_activity_photo(photo_path, provider_id)
    );

GRANT UPDATE (photo_path) ON public.activities TO authenticated;

-- ============================================================
-- 2. SAVE THE PHOTO WITH THE ACTIVITY
-- ============================================================

-- Same as in 20261207120000_add_event_type.sql, plus photo_path. An older
-- client does not send photo_path: then an update keeps the saved photo.
CREATE OR REPLACE FUNCTION public.save_activity_with_languages(
    p_activity jsonb,
    p_languages jsonb,
    p_activity_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    details public.activities := jsonb_populate_record(NULL::public.activities, p_activity);
    saved_id uuid := p_activity_id;
    activity_status text;
BEGIN
    IF saved_id IS NULL THEN
        INSERT INTO public.activities (
            title, description, category, is_tutor, type, event_type, start_date, end_date,
            target_age_ranges, schedule, price, price_period, max_participants,
            unlimited_participants, address_id, photo_path
        ) VALUES (
            details.title, details.description, details.category, details.is_tutor,
            details.type, details.event_type, details.start_date, details.end_date, details.target_age_ranges,
            details.schedule, details.price, details.price_period, details.max_participants,
            COALESCE(details.unlimited_participants, false), details.address_id, details.photo_path
        )
        RETURNING id INTO saved_id;
    ELSE
        -- Serialize saves and publication changes for this activity.
        SELECT a.status INTO activity_status
        FROM public.activities a
        WHERE a.id = saved_id AND a.provider_id = (SELECT auth.uid())
        FOR NO KEY UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'The activity does not exist or you cannot edit it';
        END IF;
    END IF;

    -- Preserve saved pairs if the provider temporarily changes category.
    IF details.category = 'language' THEN
        DELETE FROM public.languages l
        WHERE l.activity_id = saved_id
          AND NOT EXISTS (
              SELECT 1 FROM jsonb_to_recordset(p_languages) AS pair(language text, level text)
              WHERE l.language = btrim(pair.language) AND l.level = btrim(pair.level)
          );

        INSERT INTO public.languages (activity_id, language, level)
        SELECT saved_id, btrim(pair.language), btrim(pair.level)
        FROM jsonb_to_recordset(p_languages) AS pair(language text, level text)
        ON CONFLICT ON CONSTRAINT languages_activity_id_language_level_key DO NOTHING;
    END IF;

    IF p_activity_id IS NOT NULL THEN
        -- The publication trigger sees the new pairs when validating a category change.
        UPDATE public.activities a SET
            title = details.title,
            description = details.description,
            category = details.category,
            is_tutor = details.is_tutor,
            type = details.type,
            event_type = CASE
                WHEN details.type <> 'event' THEN NULL
                WHEN p_activity ? 'event_type' THEN details.event_type
                ELSE a.event_type
            END,
            start_date = details.start_date,
            end_date = details.end_date,
            target_age_ranges = details.target_age_ranges,
            schedule = details.schedule,
            price = details.price,
            price_period = details.price_period,
            max_participants = details.max_participants,
            unlimited_participants = COALESCE(details.unlimited_participants, false),
            address_id = details.address_id,
            photo_path = CASE
                WHEN p_activity ? 'photo_path' THEN details.photo_path
                ELSE a.photo_path
            END
        WHERE a.id = saved_id;

        -- The publication trigger skips an edit when only the pairs changed.
        IF activity_status = 'published' AND details.category = 'language'
           AND NOT EXISTS (
               SELECT 1 FROM public.languages l
               WHERE l.activity_id = saved_id
           ) THEN
            RAISE EXCEPTION 'Add at least one language and level to a published language activity'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN saved_id;
END;
$$;

-- ============================================================
-- 3. PHOTO BUCKET
-- ============================================================

-- Public: the app shows photos with getPublicUrl, without signed URLs.
-- Nobody can list the bucket; a photo is only reachable with its path.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('activity-photos', 'activity-photos', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp']);

-- Each company writes only in its own folder (<provider_id>/...)
CREATE POLICY "Providers upload own activity photos" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'activity-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
        AND (SELECT public.is_company())
    );
-- remove() needs SELECT and DELETE on the object
CREATE POLICY "Providers read own activity photo objects" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'activity-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );
CREATE POLICY "Providers delete own activity photos" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'activity-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );

-- ============================================================
-- 4. THE MAP AND THE FAVOURITES ALSO RETURN THE PHOTO
-- ============================================================

-- A function cannot change its columns with CREATE OR REPLACE: drop and
-- create it again, same as in 20261201190000_activities_in_bbox.sql plus
-- photo_path.
DROP FUNCTION public.activities_in_bbox(
    double precision, double precision, double precision, double precision,
    text, text[], text[], text, text, integer, integer, numeric, numeric, text, integer
);

CREATE FUNCTION public.activities_in_bbox(
    p_min_lng double precision,
    p_min_lat double precision,
    p_max_lng double precision,
    p_max_lat double precision,
    p_query text DEFAULT NULL,
    p_categories text[] DEFAULT NULL,
    p_types text[] DEFAULT NULL,
    p_city text DEFAULT NULL,
    p_postal_code text DEFAULT NULL,
    p_age_min integer DEFAULT NULL,
    p_age_max integer DEFAULT NULL,
    p_price_min numeric DEFAULT NULL,
    p_price_max numeric DEFAULT NULL,
    p_price_period text DEFAULT NULL,
    p_limit integer DEFAULT 500
)
RETURNS TABLE (
    id uuid,
    title text,
    type text,
    category text,
    start_date date,
    end_date date,
    price numeric,
    price_period text,
    photo_path text,
    latitude double precision,
    longitude double precision,
    -- Every item in the area, also the ones left out by the limit
    total_count integer
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_types text[] := nullif(p_types, '{}');
    v_area extensions.geometry;
    v_centre extensions.geography;
BEGIN
    IF p_min_lng IS NULL OR p_min_lat IS NULL OR p_max_lng IS NULL OR p_max_lat IS NULL
       OR p_min_lng < -180 OR p_max_lng > 180 OR p_min_lat < -90 OR p_max_lat > 90
       OR p_min_lng >= p_max_lng OR p_min_lat >= p_max_lat THEN
        RAISE EXCEPTION 'map_invalid_bounds' USING ERRCODE = '22023',
            HINT = 'Send the south-west and north-east corners of the visible area.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM unnest(v_types) AS requested(name)
        WHERE requested.name IS NULL
           OR requested.name NOT IN ('whole_year', 'temporary', 'event')
    ) THEN
        RAISE EXCEPTION 'map_unknown_type' USING ERRCODE = '22023';
    END IF;

    v_area := extensions.ST_MakeEnvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326);
    v_centre := extensions.ST_Centroid(v_area)::extensions.geography;

    RETURN QUERY
    WITH in_area AS (
        SELECT a.id, a.title, a.type, a.category, a.start_date, a.end_date,
               a.price, a.price_period, a.photo_path, ad.location
        FROM public.search_activity_matches(
            p_query, p_categories, p_city, p_price_min, p_price_max,
            p_age_min, p_age_max, p_postal_code, p_price_period
        ) m
        JOIN public.activities a ON a.id = m.activity_id
        JOIN public.addresses ad ON ad.id = a.address_id
        -- The bounding box check is cheap; the second one is the exact one.
        WHERE ad.location OPERATOR(extensions.&&) v_area::extensions.geography
          AND extensions.ST_Intersects(ad.location::extensions.geometry, v_area)
          AND (a.end_date IS NULL OR a.end_date >= current_date)
          AND (v_types IS NULL OR a.type = ANY (v_types))
    )
    SELECT i.id, i.title, i.type, i.category, i.start_date, i.end_date,
           i.price, i.price_period, i.photo_path,
           extensions.ST_Y(i.location::extensions.geometry),
           extensions.ST_X(i.location::extensions.geometry),
           (count(*) OVER ())::integer
    FROM in_area i
    -- When there are too many, the ones in the middle of the screen first
    ORDER BY extensions.ST_Distance(i.location, v_centre), i.id
    LIMIT greatest(1, least(coalesce(p_limit, 500), 1000));
END;
$$;

REVOKE ALL ON FUNCTION public.activities_in_bbox(
    double precision, double precision, double precision, double precision,
    text, text[], text[], text, text, integer, integer, numeric, numeric, text, integer
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activities_in_bbox(
    double precision, double precision, double precision, double precision,
    text, text[], text[], text, text, integer, integer, numeric, numeric, text, integer
) TO authenticated;

-- Same as in 20261118175935_favourites_per_family_profile.sql plus photo_path
DROP FUNCTION public.my_favourites(uuid, integer, integer);

CREATE FUNCTION public.my_favourites(
    p_family_profile_id uuid,
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    activity_id uuid,
    title text,
    category text,
    type text,
    start_date date,
    end_date date,
    target_age_ranges text[],
    price numeric,
    price_period text,
    photo_path text,
    provider_name text,
    available boolean,
    created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        a.id,
        a.title,
        a.category,
        a.type,
        a.start_date,
        a.end_date,
        a.target_age_ranges,
        a.price,
        a.price_period,
        a.photo_path,
        -- The newest technical sheet, like public_provider_contacts
        (
            SELECT ts.name FROM public.technical_sheets ts
            WHERE ts.provider_id = a.provider_id
            ORDER BY ts.created_at DESC, ts.id DESC
            LIMIT 1
        ),
        a.status = 'published'
            AND (a.end_date IS NULL OR a.end_date >= current_date)
            AND EXISTS (
                SELECT 1 FROM public.provider_profiles p
                WHERE p.provider_id = a.provider_id
                  AND p.approved_headline IS NOT NULL
                  AND p.approved_description IS NOT NULL
            ),
        f.created_at
    FROM public.favourites f
    JOIN public.activities a ON a.id = f.activity_id
    WHERE f.family_profile_id = p_family_profile_id
      AND public.is_family_profile_member(p_family_profile_id)
    ORDER BY f.created_at DESC, a.id
    LIMIT greatest(1, least(coalesce(p_limit, 20), 100))
    OFFSET greatest(0, coalesce(p_offset, 0));
$$;

REVOKE ALL ON FUNCTION public.my_favourites(uuid, integer, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_favourites(uuid, integer, integer)
    TO authenticated;
