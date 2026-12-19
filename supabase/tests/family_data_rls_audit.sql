-- #198: check the effective privileges of the final schema.
\set QUIET on
\set ON_ERROR_STOP on

BEGIN;

DO $$
DECLARE
    app_table record;
    internal_table text;
BEGIN
    FOR app_table IN
        SELECT c.oid, c.relname, c.relrowsecurity
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
    LOOP
        IF NOT app_table.relrowsecurity THEN
            RAISE EXCEPTION 'RLS missing for %', app_table.relname;
        END IF;
        IF has_any_column_privilege('anon', app_table.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
           OR has_table_privilege('anon', app_table.oid, 'DELETE,TRUNCATE,TRIGGER') THEN
            RAISE EXCEPTION 'Anonymous data privileges on %', app_table.relname;
        END IF;
    END LOOP;

    -- Private caches, rate limits, invitations and notifications are accessed
    -- by constrained RPCs or Edge Functions, never directly from the app.
    FOREACH internal_table IN ARRAY ARRAY[
        'ai_recommendation_cache', 'ai_recommendation_requests',
        'content_translations', 'enrolment_acceptance_notices', 'family_invitations',
        'listing_ai_cache', 'listing_ai_requests', 'notification_log',
        'photo_background_requests', 'search_summary_cache', 'search_summary_requests'
    ] LOOP
        IF has_any_column_privilege('authenticated', 'public.' || internal_table,
                                    'SELECT,INSERT,UPDATE,REFERENCES')
           OR has_table_privilege('authenticated', 'public.' || internal_table,
                                  'DELETE,TRUNCATE,TRIGGER') THEN
            RAISE EXCEPTION 'Direct app privileges on internal table %', internal_table;
        END IF;
    END LOOP;

    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.objects'::regclass) THEN
        RAISE EXCEPTION 'Storage objects are missing RLS';
    END IF;

    IF has_column_privilege('authenticated', 'public.activity_reviews', 'author_id', 'SELECT')
       OR has_column_privilege('authenticated', 'public.activity_reviews', 'family_group_id', 'SELECT') THEN
        RAISE EXCEPTION 'Review author or family identifiers are readable from the app';
    END IF;
    IF has_function_privilege('anon', 'public.is_my_family_review(uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Anonymous callers have access to review family membership';
    END IF;
END;
$$;

SELECT 'ok   all public tables have RLS and anonymous access is denied';
SELECT 'ok   internal family data cannot be accessed directly by authenticated accounts';
SELECT 'ok   storage objects have RLS and review identifiers are private';

ROLLBACK;
