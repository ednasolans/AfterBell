BEGIN;

DO $$
BEGIN
    IF has_table_privilege('authenticated', 'public.content_translations', 'SELECT')
       OR has_table_privilege('authenticated', 'public.content_translations', 'INSERT')
       OR has_table_privilege('anon', 'public.content_translations', 'SELECT')
       OR has_table_privilege('anon', 'public.content_translations', 'INSERT') THEN
        RAISE EXCEPTION 'The translation cache must not be accessible to client roles';
    END IF;
    IF NOT has_table_privilege('service_role', 'public.content_translations', 'SELECT')
       OR NOT has_table_privilege('service_role', 'public.content_translations', 'INSERT') THEN
        RAISE EXCEPTION 'The Edge Function needs read and insert access';
    END IF;
END $$;

ROLLBACK;
