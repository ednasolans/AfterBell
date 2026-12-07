BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
VALUES ('10000000-0000-0000-0000-000000000221', 'event-types@test.com',
        '{"account_type":"company"}', 'authenticated', 'authenticated');

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country)
VALUES ('20000000-0000-0000-0000-000000000221', '10000000-0000-0000-0000-000000000221',
        'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');

SET LOCAL request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000221","role":"authenticated"}';
SET LOCAL ROLE authenticated;

DO $$
DECLARE
    form jsonb := jsonb_build_object(
        'title', 'Festival',
        'category', 'music',
        'is_tutor', false,
        'type', 'event',
        'start_date', current_date + 1,
        'end_date', current_date + 2,
        'target_age_ranges', ARRAY['7-9'],
        'price', 5,
        'price_period', 'per_day',
        'max_participants', 12,
        'address_id', '20000000-0000-0000-0000-000000000221'
    );
    saved_id uuid;
BEGIN
    saved_id := public.save_activity_with_languages(form || '{"event_type":"cultural"}', '[]');
    IF (SELECT event_type FROM public.activities WHERE id = saved_id) IS DISTINCT FROM 'cultural' THEN
        RAISE EXCEPTION 'New event classification was not saved';
    END IF;

    PERFORM public.save_activity_with_languages(form, '[]', saved_id);
    IF (SELECT event_type FROM public.activities WHERE id = saved_id) IS DISTINCT FROM 'cultural' THEN
        RAISE EXCEPTION 'Old clients should preserve the saved event classification';
    END IF;

    PERFORM public.save_activity_with_languages(form || '{"event_type":"gastronomy"}', '[]', saved_id);
    IF (SELECT event_type FROM public.activities WHERE id = saved_id) IS DISTINCT FROM 'gastronomy' THEN
        RAISE EXCEPTION 'Updated event classification was not saved';
    END IF;

    BEGIN
        PERFORM public.save_activity_with_languages(form || '{"event_type":"unknown"}', '[]', saved_id);
        RAISE EXCEPTION 'Unsupported classification should have been rejected';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    PERFORM public.save_activity_with_languages(form || '{"type":"temporary"}', '[]', saved_id);
    IF NOT EXISTS (SELECT 1 FROM public.activities WHERE id = saved_id AND type = 'temporary' AND event_type IS NULL) THEN
        RAISE EXCEPTION 'Changing to a non-event should clear the classification';
    END IF;
END $$;

ROLLBACK;
