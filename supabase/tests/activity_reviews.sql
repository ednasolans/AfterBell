-- #206: reviews of activities, their photos and who can write them.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/activity_reviews.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- A club, family A (accepted, with a partner in the same family group) and
-- family B (only pending, rejected and cancelled requests)
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('cb000000-0000-0000-0000-00000000000a', 'review-club@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('cb000000-0000-0000-0000-0000000000f1', 'review-family-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('cb000000-0000-0000-0000-0000000000f2', 'review-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('cb000000-0000-0000-0000-0000000000f3', 'review-partner-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

UPDATE public.family_group_members
SET family_group_id = (SELECT family_group_id FROM public.family_group_members
                       WHERE account_id = 'cb000000-0000-0000-0000-0000000000f1')
WHERE account_id = 'cb000000-0000-0000-0000-0000000000f3';

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT v.id::uuid, m.family_group_id, v.name, '2018-03-01'::date
FROM (VALUES
    ('ab000000-0000-0000-0000-000000000001', 'cb000000-0000-0000-0000-0000000000f1', 'Anna'),
    ('ab000000-0000-0000-0000-000000000002', 'cb000000-0000-0000-0000-0000000000f2', 'Marc'),
    ('ab000000-0000-0000-0000-000000000003', 'cb000000-0000-0000-0000-0000000000f2', 'Leo'),
    ('ab000000-0000-0000-0000-000000000004', 'cb000000-0000-0000-0000-0000000000f2', 'Nil')
) AS v(id, account, name)
JOIN public.family_group_members m ON m.account_id = v.account::uuid;

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('bb000000-0000-0000-0000-00000000000a', 'cb000000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('cb000000-0000-0000-0000-00000000000a', 'Club', 'sports_club', '{football}', 'bb000000-0000-0000-0000-00000000000a', 'club@test.com');

INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
)
SELECT v.id::uuid, 'cb000000-0000-0000-0000-00000000000a', 'bb000000-0000-0000-0000-00000000000a',
       v.title, 'football', '{7-9}', '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]',
       10, 'per_month', 10, 'published'
FROM (VALUES
    ('db000000-0000-0000-0000-000000000001', 'Football'),
    ('db000000-0000-0000-0000-000000000002', 'Swimming')
) AS v(id, title);

INSERT INTO public.enrolment_requests (activity_id, customer_id, family_profile_id, status) VALUES
    ('db000000-0000-0000-0000-000000000001', 'cb000000-0000-0000-0000-0000000000f1', 'ab000000-0000-0000-0000-000000000001', 'accepted'),
    ('db000000-0000-0000-0000-000000000001', 'cb000000-0000-0000-0000-0000000000f2', 'ab000000-0000-0000-0000-000000000002', 'pending'),
    ('db000000-0000-0000-0000-000000000001', 'cb000000-0000-0000-0000-0000000000f2', 'ab000000-0000-0000-0000-000000000003', 'rejected'),
    ('db000000-0000-0000-0000-000000000001', 'cb000000-0000-0000-0000-0000000000f2', 'ab000000-0000-0000-0000-000000000004', 'cancelled');

-- Runs a statement and prints "ok" if it fails with the expected message,
-- or if it succeeds when no message is expected
CREATE FUNCTION pg_temp.expect(p_name text, p_sql text, p_message text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
    EXECUTE p_sql;
    IF p_message IS NULL THEN RETURN 'ok   ' || p_name; END IF;
    RETURN 'FAIL ' || p_name || ': no error';
EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = p_message THEN RETURN 'ok   ' || p_name; END IF;
    RETURN 'FAIL ' || p_name || ': ' || SQLERRM;
END;
$$;

-- Compares a value read with a query
CREATE FUNCTION pg_temp.check(p_name text, p_actual text, p_expected text)
RETURNS text LANGUAGE sql AS $$
    SELECT CASE WHEN p_actual IS NOT DISTINCT FROM p_expected THEN 'ok   ' || p_name
                ELSE 'FAIL ' || p_name || ': got ' || coalesce(p_actual, 'NULL') END;
$$;

CREATE FUNCTION pg_temp.login(p_user text)
RETURNS void LANGUAGE sql AS $$
    SELECT set_config('request.jwt.claims',
        json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- Ids are kept here so later steps can use them
CREATE TEMP TABLE ids (name text PRIMARY KEY, id uuid);
GRANT ALL ON ids TO authenticated;

SELECT pg_temp.check('the photos bucket is public',
    (SELECT public::text FROM storage.buckets WHERE id = 'review-photos'),
    'true');

-- ----------------------------------------------------------------- who can review
DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f2'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('a family with pending, rejected or cancelled requests cannot review',
    $q$INSERT INTO public.activity_reviews (activity_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000001', 5)$q$,
    'Only families accepted in this activity can review it');
SELECT pg_temp.expect('a family without a request cannot review',
    $q$INSERT INTO public.activity_reviews (activity_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000002', 5)$q$,
    'Only families accepted in this activity can review it');
SELECT pg_temp.check('the form says that this family cannot review',
    (SELECT (review_id IS NULL)::text || ' ' || can_review
     FROM public.my_activity_review('db000000-0000-0000-0000-000000000001')),
    'true false');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-00000000000a'); END $$;
SELECT pg_temp.expect('a provider cannot review',
    $q$INSERT INTO public.activity_reviews (activity_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000001', 5)$q$,
    'Only families can review activities');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f1'); END $$;
SELECT pg_temp.check('the form says that the accepted family can review',
    (SELECT (review_id IS NULL)::text || ' ' || can_review
     FROM public.my_activity_review('db000000-0000-0000-0000-000000000001')),
    'true true');
SELECT pg_temp.expect('a rating must be between 1 and 5',
    $q$INSERT INTO public.activity_reviews (activity_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000001', 6)$q$,
    'new row for relation "activity_reviews" violates check constraint "activity_reviews_rating_check"');
SELECT pg_temp.expect('a text longer than 1000 characters is rejected',
    $q$INSERT INTO public.activity_reviews (activity_id, rating, body)
       VALUES ('db000000-0000-0000-0000-000000000001', 5, repeat('a', 1001))$q$,
    'new row for relation "activity_reviews" violates check constraint "activity_reviews_body_check"');
SELECT pg_temp.expect('the app cannot choose the author',
    $q$INSERT INTO public.activity_reviews (activity_id, author_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000001', 'cb000000-0000-0000-0000-0000000000f2', 5)$q$,
    'permission denied for table activity_reviews');
SELECT pg_temp.expect('the accepted family reviews the activity',
    $q$WITH r AS (
        INSERT INTO public.activity_reviews (activity_id, rating, body)
        VALUES ('db000000-0000-0000-0000-000000000001', 5, 'Great coach') RETURNING id)
       INSERT INTO ids SELECT 'review', id FROM r$q$);
SELECT pg_temp.check('the review belongs to its family',
    (SELECT public.is_my_family_review(id)::text FROM public.activity_reviews),
    'true');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f3'); END $$;
SELECT pg_temp.expect('the family cannot review the same activity twice',
    $q$INSERT INTO public.activity_reviews (activity_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000001', 1)$q$,
    'Your family has already reviewed this activity');
SELECT pg_temp.check('the partner sees the review of the family, but it is not theirs',
    (SELECT (review_id = (SELECT id FROM ids WHERE name = 'review'))::text || ' ' || is_mine || ' ' || can_review
     FROM public.my_activity_review('db000000-0000-0000-0000-000000000001')),
    'true false false');

-- ----------------------------------------------------------------- editing
UPDATE public.activity_reviews SET rating = 1;
DELETE FROM public.activity_reviews;
SELECT pg_temp.check('only the author can edit or delete it, not the partner',
    (SELECT rating::text FROM public.activity_reviews),
    '5');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-00000000000a'); END $$;
UPDATE public.activity_reviews SET rating = 1, body = 'Changed';
DELETE FROM public.activity_reviews;
SELECT pg_temp.check('the provider cannot edit or delete a review',
    (SELECT rating || ' ' || body FROM public.activity_reviews),
    '5 Great coach');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f1'); END $$;
SELECT pg_temp.expect('the author edits the rating and the text',
    $q$UPDATE public.activity_reviews SET rating = 4, body = 'Good coach'$q$);
SELECT pg_temp.check('the review is changed',
    (SELECT rating || ' ' || body FROM public.activity_reviews),
    '4 Good coach');
SELECT pg_temp.expect('a review cannot be moved to another activity',
    $q$UPDATE public.activity_reviews SET activity_id = 'db000000-0000-0000-0000-000000000002'$q$,
    'permission denied for table activity_reviews');

-- ----------------------------------------------------------------- photos
SELECT pg_temp.expect('the author adds three photos',
    $q$INSERT INTO public.activity_review_photos (review_id, storage_path, position)
       SELECT r.id, r.id || '/' || n || '.jpg', n
       FROM ids r, generate_series(1, 3) n WHERE r.name = 'review'$q$);
SELECT pg_temp.expect('a fourth photo is rejected',
    $q$INSERT INTO public.activity_review_photos (review_id, storage_path, position)
       SELECT id, id || '/4.jpg', 4 FROM ids WHERE name = 'review'$q$,
    'new row for relation "activity_review_photos" violates check constraint "activity_review_photos_position_check"');
SELECT pg_temp.expect('a photo must be in the folder of its review',
    $q$INSERT INTO public.activity_review_photos (review_id, storage_path, position)
       SELECT id, 'other/1.jpg', 1 FROM ids WHERE name = 'review'$q$,
    'new row for relation "activity_review_photos" violates check constraint "activity_review_photos_in_review_folder"');
SELECT pg_temp.expect('the author uploads a file to the folder of the review',
    $q$INSERT INTO storage.objects (bucket_id, name)
       SELECT 'review-photos', id || '/1.jpg' FROM ids WHERE name = 'review'$q$);
SELECT pg_temp.expect('nobody can upload to a folder that is not a review',
    $q$INSERT INTO storage.objects (bucket_id, name) VALUES ('review-photos', 'anything/1.jpg')$q$,
    'new row violates row-level security policy for table "objects"');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f3'); END $$;
SELECT pg_temp.expect('the partner cannot add photos to the review',
    $q$INSERT INTO public.activity_review_photos (review_id, storage_path, position)
       SELECT id, id || '/x.jpg', 1 FROM ids WHERE name = 'review'$q$,
    'new row violates row-level security policy for table "activity_review_photos"');
SELECT pg_temp.expect('another account cannot upload files to the review',
    $q$INSERT INTO storage.objects (bucket_id, name)
       SELECT 'review-photos', id || '/2.jpg' FROM ids WHERE name = 'review'$q$,
    'new row violates row-level security policy for table "objects"');
DELETE FROM public.activity_review_photos;
SELECT pg_temp.check('the partner cannot delete the photos',
    (SELECT count(*)::text FROM public.activity_review_photos),
    '3');

-- ----------------------------------------------------------------- reading
DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f2'); END $$;
SELECT pg_temp.expect('another customer cannot read the review author id',
    $q$SELECT author_id FROM public.activity_reviews$q$,
    'permission denied for table activity_reviews');
SELECT pg_temp.expect('another customer cannot read the review family id',
    $q$SELECT family_group_id FROM public.activity_reviews$q$,
    'permission denied for table activity_reviews');
SELECT pg_temp.check('another customer cannot identify the family through the helper',
    (SELECT public.is_my_family_review(id)::text FROM ids WHERE name = 'review'),
    'false');
SELECT pg_temp.check('another customer reads the review with its photos, in order',
    (SELECT rating || ' ' || body || ' ' || array_length(photo_paths, 1) || ' '
            || (photo_paths[1] LIKE '%/1.jpg') || ' ' || is_mine || ' ' || is_my_family
     FROM public.list_activity_reviews('db000000-0000-0000-0000-000000000001')),
    '4 Good coach 3 true false false');

DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f1'); END $$;
SELECT pg_temp.check('the author sees that the review is theirs',
    (SELECT is_mine || ' ' || is_my_family
     FROM public.list_activity_reviews('db000000-0000-0000-0000-000000000001')),
    'true true');

-- A second review, from family B once it is accepted
RESET ROLE;
UPDATE public.enrolment_requests SET status = 'accepted'
WHERE family_profile_id = 'ab000000-0000-0000-0000-000000000002';
DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f2'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect('family B reviews it once accepted',
    $q$INSERT INTO public.activity_reviews (activity_id, rating)
       VALUES ('db000000-0000-0000-0000-000000000001', 3)$q$);

SELECT pg_temp.check('the cards get the average rating and the number of reviews',
    (SELECT string_agg(activity_id || ':' || average_rating || ':' || review_count, ', ')
     FROM public.activity_ratings(ARRAY['db000000-0000-0000-0000-000000000001',
                                        'db000000-0000-0000-0000-000000000002']::uuid[])),
    'db000000-0000-0000-0000-000000000001:3.5:2');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('a visitor without an account cannot read reviews',
    $q$SELECT count(*) FROM public.activity_reviews$q$,
    'permission denied for table activity_reviews');

-- ----------------------------------------------------------------- unpublished activity
RESET ROLE;
UPDATE public.activities SET status = 'draft' WHERE id = 'db000000-0000-0000-0000-000000000001';
-- The partner of family A wrote no review
DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f3'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('customers do not see the reviews of an unpublished activity',
    (SELECT count(*)::text FROM public.list_activity_reviews('db000000-0000-0000-0000-000000000001')),
    '0');
DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-00000000000a'); END $$;
SELECT pg_temp.check('the provider still sees them',
    (SELECT count(*)::text FROM public.list_activity_reviews('db000000-0000-0000-0000-000000000001')),
    '2');

-- ----------------------------------------------------------------- deleting
DO $$ BEGIN PERFORM pg_temp.login('cb000000-0000-0000-0000-0000000000f1'); END $$;
SELECT pg_temp.check('the author still sees their review',
    (SELECT count(*)::text FROM public.list_activity_reviews('db000000-0000-0000-0000-000000000001')),
    '1');
SELECT pg_temp.expect('the author deletes the review',
    $q$DELETE FROM public.activity_reviews WHERE id = (SELECT id FROM ids WHERE name = 'review')$q$);
RESET ROLE;
SELECT pg_temp.check('its photos are deleted with it',
    (SELECT count(*)::text FROM public.activity_review_photos),
    '0');

ROLLBACK;
