-- #182: second-hand items that families sell to other families (C5).
-- Every logged-in user reads the published items; only the seller reads its
-- sold items and changes or deletes them. Only customer accounts sell.
-- Photos live in the public Storage bucket marketplace-photos, in a folder per
-- seller; the item stores their paths.

-- ============================================================
-- 1. PHOTO PATHS
-- ============================================================

-- True when there are 1 to 5 photos and every path is a file of the seller's
-- folder (<seller_id>/<name>.<jpg|jpeg|png|webp>). It does not check that the
-- file exists: an item with a broken path only shows a missing image.
CREATE FUNCTION public.is_valid_marketplace_photos(p_photos text[], p_seller_id uuid)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT cardinality(p_photos) BETWEEN 1 AND 5
       AND NOT EXISTS (
           SELECT 1 FROM unnest(p_photos) AS p(path)
           WHERE p.path IS NULL
              OR p.path !~ ('^' || p_seller_id::text || '/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png|webp)$')
       );
$$;

REVOKE ALL ON FUNCTION public.is_valid_marketplace_photos(text[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_marketplace_photos(text[], uuid) TO authenticated;

-- ============================================================
-- 2. TABLE
-- ============================================================

CREATE TABLE public.marketplace_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id uuid NOT NULL DEFAULT auth.uid()
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    title text NOT NULL
        CHECK (btrim(title) <> '' AND char_length(title) <= 80),
    description text
        CHECK (description IS NULL OR (btrim(description) <> '' AND char_length(description) <= 1000)),
    price numeric(8, 2) NOT NULL CHECK (price >= 0),
    -- The same categories as activities, so the filter chips are shared
    category text NOT NULL
        REFERENCES public.categories(name) ON UPDATE RESTRICT ON DELETE RESTRICT,
    type text NOT NULL CHECK (
        type IN ('clothing', 'footwear', 'instrument', 'books', 'accessories', 'equipment')
    ),
    clothing_size text CHECK (
        clothing_size IN ('2y', '4y', '6y', '8y', '10y', '12y', '14y', '16y',
                          'xs', 's', 'm', 'l', 'xl', 'xxl')
    ),
    -- EU shoe size
    shoe_size smallint CHECK (shoe_size BETWEEN 16 AND 48),
    photos text[] NOT NULL,
    status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'sold')),
    created_at timestamptz NOT NULL DEFAULT now(),
    -- Only clothing has a clothing size and only footwear a shoe size
    CONSTRAINT marketplace_item_size_matches_type CHECK (
        (type = 'clothing' AND clothing_size IS NOT NULL AND shoe_size IS NULL)
        OR (type = 'footwear' AND shoe_size IS NOT NULL AND clothing_size IS NULL)
        OR (type NOT IN ('clothing', 'footwear') AND clothing_size IS NULL AND shoe_size IS NULL)
    ),
    CONSTRAINT marketplace_item_photos_are_valid CHECK (
        public.is_valid_marketplace_photos(photos, seller_id)
    )
);

CREATE INDEX marketplace_items_seller_id_idx ON public.marketplace_items(seller_id);

-- ============================================================
-- 3. PRIVILEGES AND RLS
-- ============================================================

-- The app never sends id, seller_id or created_at
REVOKE ALL ON TABLE public.marketplace_items FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.marketplace_items TO authenticated;
GRANT INSERT (title, description, price, category, type, clothing_size, shoe_size, photos)
    ON TABLE public.marketplace_items TO authenticated;
GRANT UPDATE (title, description, price, category, type, clothing_size, shoe_size, photos, status)
    ON TABLE public.marketplace_items TO authenticated;

ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;

-- Sold items disappear from the search but stay visible to their seller
CREATE POLICY "Read published or own marketplace items" ON public.marketplace_items
    FOR SELECT TO authenticated
    USING (status = 'published' OR seller_id = (SELECT auth.uid()));
CREATE POLICY "Customers insert own marketplace items" ON public.marketplace_items
    FOR INSERT TO authenticated
    WITH CHECK (seller_id = (SELECT auth.uid()) AND NOT (SELECT public.is_company()));
CREATE POLICY "Sellers update own marketplace items" ON public.marketplace_items
    FOR UPDATE TO authenticated
    USING (seller_id = (SELECT auth.uid()))
    WITH CHECK (seller_id = (SELECT auth.uid()));
CREATE POLICY "Sellers delete own marketplace items" ON public.marketplace_items
    FOR DELETE TO authenticated
    USING (seller_id = (SELECT auth.uid()));

-- ============================================================
-- 4. PHOTO BUCKET
-- ============================================================

-- Public: the app shows photos with getPublicUrl, without signed URLs.
-- Nobody can list the bucket; a photo is only reachable with its path.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('marketplace-photos', 'marketplace-photos', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp']);

-- Each customer writes only in its own folder (<seller_id>/...)
CREATE POLICY "Customers upload own marketplace photos" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'marketplace-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
        AND NOT (SELECT public.is_company())
    );
-- remove() needs SELECT and DELETE on the object
CREATE POLICY "Sellers read own marketplace photo objects" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'marketplace-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );
CREATE POLICY "Sellers delete own marketplace photos" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'marketplace-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    );
