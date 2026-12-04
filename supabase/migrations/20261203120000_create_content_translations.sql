-- Only the translation Edge Function can read or write the shared cache.
CREATE TABLE public.content_translations (
    provider_id uuid NOT NULL REFERENCES public.provider_profiles(provider_id) ON DELETE CASCADE,
    source_hash text NOT NULL CHECK (source_hash ~ '^[0-9a-f]{64}$'),
    locale text NOT NULL CHECK (locale IN ('ca', 'es', 'en')),
    description text NOT NULL CHECK (btrim(description) <> '' AND char_length(description) <= 4000),
    PRIMARY KEY (provider_id, source_hash, locale)
);

ALTER TABLE public.content_translations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.content_translations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.content_translations TO service_role;
