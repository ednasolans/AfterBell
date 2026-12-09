-- #184: search of the second-hand marketplace (C5). Families find published
-- items by text and filter them by sport (category), type, clothing size, shoe
-- size and price. Decisions documented in docs/features/marketplace.md (section 7).

-- Serves the order of the results (newest first) and only holds the rows the
-- search can return
CREATE INDEX marketplace_items_published_created_idx
    ON public.marketplace_items (created_at DESC, id) WHERE status = 'published';
-- Serves the sport filter (category = ANY (...))
CREATE INDEX marketplace_items_category_idx ON public.marketplace_items (category);

-- Published items that match the text and every filter, newest first.
--   * Every filter is optional: NULL (or an empty list) means "not applied".
--     The filters and the text are combined with AND.
--   * Text: same limits and errors as search_activities (2 to 100 characters,
--     at most 5 words). Every word must appear in the title or the
--     description, in any order, ignoring case and accents. LIKE wildcards
--     typed by the user (% _ \) are escaped: they are plain text.
--   * The text is normalised when searching: unaccent is not immutable, so it
--     cannot be indexed. Enough for the number of items of a school year.
--   * Price range with both limits included. The app leaves a limit out
--     when the slider is at that end.
--   * Unknown values raise an error (SQLSTATE 22023) instead of returning
--     nothing, so a mistake in the app is visible.
--   * Only published items: through RLS the seller also reads its sold ones.
--   * SECURITY INVOKER, so RLS applies too.
CREATE FUNCTION public.search_marketplace_items(
    p_query text DEFAULT NULL,
    p_categories text[] DEFAULT NULL,
    p_type text DEFAULT NULL,
    p_clothing_size text DEFAULT NULL,
    p_shoe_size integer DEFAULT NULL,
    p_price_min numeric DEFAULT NULL,
    p_price_max numeric DEFAULT NULL,
    p_limit integer DEFAULT 50
)
RETURNS SETOF public.marketplace_items
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    v_text text := lower(extensions.unaccent(btrim(coalesce(p_query, ''))));
    v_categories text[] := nullif(p_categories, '{}');
    v_terms text[];
BEGIN
    IF v_text <> '' AND char_length(v_text) < 2 THEN
        RAISE EXCEPTION 'search_query_too_short' USING ERRCODE = '22023';
    END IF;
    IF char_length(v_text) > 100 THEN
        RAISE EXCEPTION 'search_query_too_long' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
        SELECT 1 FROM unnest(v_categories) AS requested(name)
        WHERE NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.name = requested.name)
    ) THEN
        RAISE EXCEPTION 'search_unknown_category' USING ERRCODE = '22023';
    END IF;

    -- Same lists as the CHECK constraints of marketplace_items
    IF p_type IS NOT NULL AND p_type NOT IN (
        'clothing', 'footwear', 'instrument', 'books', 'accessories', 'equipment'
    ) THEN
        RAISE EXCEPTION 'search_unknown_item_type' USING ERRCODE = '22023';
    END IF;
    IF p_clothing_size IS NOT NULL AND p_clothing_size NOT IN (
        '2y', '4y', '6y', '8y', '10y', '12y', '14y', '16y', 'xs', 's', 'm', 'l', 'xl', 'xxl'
    ) THEN
        RAISE EXCEPTION 'search_unknown_clothing_size' USING ERRCODE = '22023';
    END IF;
    IF p_shoe_size IS NOT NULL AND p_shoe_size NOT BETWEEN 16 AND 48 THEN
        RAISE EXCEPTION 'search_invalid_shoe_size' USING ERRCODE = '22023';
    END IF;
    IF p_price_min < 0 OR p_price_max < 0 THEN
        RAISE EXCEPTION 'search_negative_price' USING ERRCODE = '22023';
    END IF;
    IF p_price_min > p_price_max THEN
        RAISE EXCEPTION 'search_invalid_price_range' USING ERRCODE = '22023';
    END IF;

    -- At most 5 words, each one escaped as a LIKE pattern
    SELECT coalesce(array_agg('%' || replace(replace(replace(t.w, '\', '\\'), '%', '\%'), '_', '\_') || '%'), '{}')
    INTO v_terms
    FROM (SELECT w FROM regexp_split_to_table(v_text, '\s+') AS w WHERE w <> '' LIMIT 5) t;

    RETURN QUERY
    SELECT i.*
    FROM public.marketplace_items i
    WHERE i.status = 'published'
      AND NOT EXISTS (
          SELECT 1 FROM unnest(v_terms) AS term
          WHERE lower(extensions.unaccent(i.title || ' ' || coalesce(i.description, ''))) NOT LIKE term
      )
      AND (v_categories IS NULL OR i.category = ANY (v_categories))
      AND (p_type IS NULL OR i.type = p_type)
      AND (p_clothing_size IS NULL OR i.clothing_size = p_clothing_size)
      AND (p_shoe_size IS NULL OR i.shoe_size = p_shoe_size)
      AND (p_price_min IS NULL OR i.price >= p_price_min)
      AND (p_price_max IS NULL OR i.price <= p_price_max)
    ORDER BY i.created_at DESC, i.id
    LIMIT greatest(1, least(coalesce(p_limit, 50), 100));
END; $$;

REVOKE ALL ON FUNCTION public.search_marketplace_items(text, text[], text, text, integer, numeric, numeric, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_marketplace_items(text, text[], text, text, integer, numeric, numeric, integer)
    TO authenticated;

-- The highest price of the published items, rounded up to whole euros, or
-- NULL when nothing is published: the top of the price slider of the search
CREATE FUNCTION public.marketplace_max_price()
RETURNS numeric
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
    SELECT ceil(max(price)) FROM public.marketplace_items WHERE status = 'published';
$$;

REVOKE ALL ON FUNCTION public.marketplace_max_price() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketplace_max_price() TO authenticated;
