BEGIN;

SET LOCAL ROLE authenticated;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.categories WHERE name = 'basketball'
          AND (label_ca, label_es, label_en) = ('Bàsquet', 'Baloncesto', 'Basketball')
    ) THEN
        RAISE EXCEPTION 'Authenticated users should read all three category labels';
    END IF;

    BEGIN
        UPDATE public.categories SET label_ca = 'Changed' WHERE name = 'football';
        RAISE EXCEPTION 'Authenticated users should not write category labels';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
END $$;

RESET ROLE;

DO $$
BEGIN
    BEGIN
        INSERT INTO public.categories (name, category_type, label_ca, label_es, label_en)
        VALUES ('test_category', 'individual', '', 'Prueba', 'Test');
        RAISE EXCEPTION 'Blank labels should be rejected';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    BEGIN
        INSERT INTO public.categories (name, category_type, label_es, label_en)
        VALUES ('test_category', 'individual', 'Prueba', 'Test');
        RAISE EXCEPTION 'Missing labels should be rejected';
    EXCEPTION WHEN not_null_violation THEN
        NULL;
    END;
END $$;

ROLLBACK;
