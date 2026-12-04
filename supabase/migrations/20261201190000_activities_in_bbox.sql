-- #170: activities and events in the visible area of the map (C3).
-- The map uses the same filters and the same visibility rules as the search
-- (search_activity_matches: published, approved provider), plus the area of
-- the screen and the type. Activities that have finished are not shown (team
-- decision), and addresses without a location cannot be placed on the map.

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
               a.price, a.price_period, ad.location
        FROM public.search_activity_matches(
            p_query, p_categories, p_city, p_price_min, p_price_max,
            p_age_min, p_age_max, p_postal_code, p_price_period
        ) m
        JOIN public.activities a ON a.id = m.activity_id
        JOIN public.addresses ad ON ad.id = a.address_id
        -- The bounding box check is cheap; the second one is the exact one.
        -- The filters of the search run first (search_activity_matches), so
        -- the spatial index is not used: enough for the number of activities
        -- of the project.
        WHERE ad.location OPERATOR(extensions.&&) v_area::extensions.geography
          AND extensions.ST_Intersects(ad.location::extensions.geometry, v_area)
          AND (a.end_date IS NULL OR a.end_date >= current_date)
          AND (v_types IS NULL OR a.type = ANY (v_types))
    )
    SELECT i.id, i.title, i.type, i.category, i.start_date, i.end_date,
           i.price, i.price_period,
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
