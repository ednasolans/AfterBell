-- #223: conversations and messages of the chat, and who can read them,
-- about enrolment requests and marketplace items.
-- Run on the local database; everything is rolled back:
--   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/chat.sql
-- Every line of the result must start with "ok".

\set QUIET on
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

-- Two clubs and three customer accounts. The partner is in the same family
-- group as family A, but did not make the request.
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role) VALUES
    ('ca000000-0000-0000-0000-00000000000a', 'chat-club-a@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('ca000000-0000-0000-0000-00000000000b', 'chat-club-b@test.com', '{"account_type":"company"}', 'authenticated', 'authenticated'),
    ('ca000000-0000-0000-0000-0000000000f1', 'chat-family-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ca000000-0000-0000-0000-0000000000f2', 'chat-family-b@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated'),
    ('ca000000-0000-0000-0000-0000000000f3', 'chat-partner-a@test.com', '{"account_type":"customer"}', 'authenticated', 'authenticated');

UPDATE public.family_group_members
SET family_group_id = (SELECT family_group_id FROM public.family_group_members
                       WHERE account_id = 'ca000000-0000-0000-0000-0000000000f1')
WHERE account_id = 'ca000000-0000-0000-0000-0000000000f3';

INSERT INTO public.family_profiles (id, family_group_id, first_name, date_of_birth)
SELECT v.id::uuid, m.family_group_id, v.name, v.birth::date
FROM (VALUES
    ('aa000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-0000000000f1', 'Anna', '2018-03-01'),
    ('aa000000-0000-0000-0000-000000000002', 'ca000000-0000-0000-0000-0000000000f1', 'Pau', '2019-06-15')
) AS v(id, account, name, birth)
JOIN public.family_group_members m ON m.account_id = v.account::uuid;

INSERT INTO public.addresses (id, provider_id, street, number, postal_code, city, province, country) VALUES
    ('ba000000-0000-0000-0000-00000000000a', 'ca000000-0000-0000-0000-00000000000a', 'C/ Major', '1', '25001', 'Lleida', 'Lleida', 'Spain');
INSERT INTO public.technical_sheets (provider_id, name, provider_type, activity_types, address_id, email)
VALUES ('ca000000-0000-0000-0000-00000000000a', 'Club A', 'sports_club', '{football}', 'ba000000-0000-0000-0000-00000000000a', 'club-a@test.com');

INSERT INTO public.activities (
    id, provider_id, address_id, title, category, target_age_ranges, schedule,
    price, price_period, max_participants, status
) VALUES (
    'da000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-00000000000a',
    'ba000000-0000-0000-0000-00000000000a', 'Football', 'football', '{7-9}',
    '[{"day":"monday","startTime":"17:00","endTime":"18:00"}]', 10, 'per_month', 10, 'published'
);

-- A pending request (Anna) and a rejected one (Pau), both made by family A
INSERT INTO public.enrolment_requests (id, activity_id, customer_id, family_profile_id, status) VALUES
    ('ea000000-0000-0000-0000-000000000001', 'da000000-0000-0000-0000-000000000001',
     'ca000000-0000-0000-0000-0000000000f1', 'aa000000-0000-0000-0000-000000000001', 'pending'),
    ('ea000000-0000-0000-0000-000000000002', 'da000000-0000-0000-0000-000000000001',
     'ca000000-0000-0000-0000-0000000000f1', 'aa000000-0000-0000-0000-000000000002', 'rejected');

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

-- ----------------------------------------------------------------- table rules
SELECT pg_temp.expect('a conversation has the id of its context',
    $q$INSERT INTO public.conversations (context, customer_id, owner_id)
       VALUES ('marketplace', 'ca000000-0000-0000-0000-0000000000f1', 'ca000000-0000-0000-0000-0000000000f2')$q$,
    'new row for relation "conversations" violates check constraint "conversations_one_context"');
SELECT pg_temp.expect('a conversation is between two different accounts',
    $q$INSERT INTO public.conversations (context, marketplace_item_id, customer_id, owner_id)
       VALUES ('marketplace', gen_random_uuid(), 'ca000000-0000-0000-0000-0000000000f1',
        'ca000000-0000-0000-0000-0000000000f1')$q$,
    'new row for relation "conversations" violates check constraint "conversations_two_accounts"');
SELECT pg_temp.check('new messages are sent with Realtime',
    (SELECT count(*)::text FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'),
    '1');

-- ----------------------------------------------------------------- family opens the chat
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('the family opens the chat of a pending request',
    $q$INSERT INTO ids VALUES ('chat', public.start_enrolment_conversation(
        'ea000000-0000-0000-0000-000000000001'))$q$);
SELECT pg_temp.check('opening it again returns the same conversation',
    (public.start_enrolment_conversation('ea000000-0000-0000-0000-000000000001')
     = (SELECT id FROM ids WHERE name = 'chat'))::text,
    'true');
SELECT pg_temp.expect('a rejected request cannot start a chat',
    $q$SELECT public.start_enrolment_conversation('ea000000-0000-0000-0000-000000000002')$q$,
    'Only pending or accepted requests can start a chat');
SELECT pg_temp.expect('an unknown request cannot start a chat',
    $q$SELECT public.start_enrolment_conversation(gen_random_uuid())$q$,
    'Request not found');
SELECT pg_temp.expect('a conversation cannot be inserted directly',
    $q$INSERT INTO public.conversations (context, enrolment_request_id, customer_id, owner_id)
       VALUES ('enrolment', 'ea000000-0000-0000-0000-000000000002',
        'ca000000-0000-0000-0000-0000000000f1', 'ca000000-0000-0000-0000-00000000000a')$q$,
    'permission denied for table conversations');

SELECT pg_temp.expect('the family sends a message',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), 'Hello, is there a place?')$q$);
SELECT pg_temp.check('the sender is the logged-in account',
    (SELECT sender_id::text FROM public.messages WHERE conversation_id = (SELECT id FROM ids WHERE name = 'chat')),
    'ca000000-0000-0000-0000-0000000000f1');
SELECT pg_temp.check('the conversation keeps the time of the last message',
    (SELECT (last_message_at IS NOT NULL)::text FROM public.conversations
     WHERE id = (SELECT id FROM ids WHERE name = 'chat')),
    'true');
SELECT pg_temp.expect('nobody can send a message in the name of another account',
    $q$INSERT INTO public.messages (conversation_id, sender_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), 'ca000000-0000-0000-0000-00000000000a', 'Fake')$q$,
    'permission denied for table messages');
SELECT pg_temp.expect('the app cannot choose the time of a message',
    $q$INSERT INTO public.messages (conversation_id, body, created_at)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), 'Old', now() - interval '1 day')$q$,
    'permission denied for table messages');
SELECT pg_temp.expect('an empty message is rejected',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), '')$q$,
    'new row for relation "messages" violates check constraint "messages_body_check"');
SELECT pg_temp.expect('a message with spaces around is rejected',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), ' Hi ')$q$,
    'new row for relation "messages" violates check constraint "messages_body_check"');
SELECT pg_temp.expect('a message longer than 2000 characters is rejected',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), repeat('a', 2001))$q$,
    'new row for relation "messages" violates check constraint "messages_body_check"');

SELECT pg_temp.expect('messages cannot be edited',
    $q$UPDATE public.messages SET body = 'Changed'$q$,
    'permission denied for table messages');
SELECT pg_temp.expect('messages cannot be deleted',
    $q$DELETE FROM public.messages$q$,
    'permission denied for table messages');

-- Moves the first message back, because both messages of this test are sent
-- in the same transaction, at the same time
RESET ROLE;
UPDATE public.messages SET created_at = created_at - interval '1 minute';
SET LOCAL ROLE authenticated;

-- ----------------------------------------------------------------- provider answers
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-00000000000a'); END $$;

SELECT pg_temp.check('the provider opens the same conversation',
    (public.start_enrolment_conversation('ea000000-0000-0000-0000-000000000001')
     = (SELECT id FROM ids WHERE name = 'chat'))::text,
    'true');
SELECT pg_temp.check('the provider reads the message of the family',
    (SELECT string_agg(body, ', ') FROM public.messages),
    'Hello, is there a place?');
SELECT pg_temp.expect('the provider answers',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), 'Yes, see you on Monday')$q$);
SELECT pg_temp.check('the provider list shows the profile, the activity and the last message',
    (SELECT other_name || ' | ' || subject || ' | ' || last_message || ' | ' || is_owner || ' | ' || is_open
     FROM public.my_conversations()),
    'Anna | Football | Yes, see you on Monday | true | true');

-- ----------------------------------------------------------------- family list
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f1'); END $$;

SELECT pg_temp.check('the family list shows the name of the provider',
    (SELECT other_name || ' | ' || subject || ' | ' || is_owner FROM public.my_conversations()),
    'Club A | Football | false');
SELECT pg_temp.check('the list can show only one context',
    (SELECT count(*)::text FROM public.my_conversations('marketplace')),
    '0');

-- ----------------------------------------------------------------- a third user
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f2'); END $$;

SELECT pg_temp.check('a third user cannot read the conversation',
    (SELECT count(*)::text FROM public.conversations),
    '0');
SELECT pg_temp.check('a third user cannot read its messages',
    (SELECT count(*)::text FROM public.messages),
    '0');
SELECT pg_temp.check('a third user does not see it in the list',
    (SELECT count(*)::text FROM public.my_conversations()),
    '0');
SELECT pg_temp.expect('a third user cannot write in the conversation',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), 'Hi')$q$,
    'new row violates row-level security policy for table "messages"');
SELECT pg_temp.expect('a third user cannot open the chat of a request',
    $q$SELECT public.start_enrolment_conversation('ea000000-0000-0000-0000-000000000001')$q$,
    'Not a participant of this request');

DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-00000000000b'); END $$;
SELECT pg_temp.check('another provider cannot read the conversation',
    (SELECT count(*)::text FROM public.messages),
    '0');

-- Team decision: only the account that made the request, not its whole family
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f3'); END $$;
SELECT pg_temp.check('another member of the family cannot read the conversation',
    (SELECT count(*)::text FROM public.messages),
    '0');
SELECT pg_temp.expect('another member of the family cannot open the chat',
    $q$SELECT public.start_enrolment_conversation('ea000000-0000-0000-0000-000000000001')$q$,
    'Not a participant of this request');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.expect('a visitor without an account cannot read messages',
    $q$SELECT count(*) FROM public.messages$q$,
    'permission denied for table messages');

-- ----------------------------------------------------------------- request cancelled
RESET ROLE;
UPDATE public.enrolment_requests SET status = 'cancelled'
WHERE id = 'ea000000-0000-0000-0000-000000000001';
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('nobody can write after the request is cancelled',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'chat'), 'Are you there?')$q$,
    'new row violates row-level security policy for table "messages"');
SELECT pg_temp.check('the old messages can still be read',
    (SELECT count(*)::text FROM public.messages),
    '2');
SELECT pg_temp.check('the list marks the conversation as closed',
    (SELECT is_open::text FROM public.my_conversations()),
    'false');

-- ----------------------------------------------------------------- marketplace
-- Family B sells two items: football boots and a bike that is already sold
RESET ROLE;
INSERT INTO public.marketplace_items (id, seller_id, title, price, category, type, shoe_size, photos, status) VALUES
    ('ea000000-0000-0000-0000-0000000000b1', 'ca000000-0000-0000-0000-0000000000f2', 'Football boots',
     15, 'football', 'footwear', 32, ARRAY['ca000000-0000-0000-0000-0000000000f2/boots.jpg'], 'published');
INSERT INTO public.marketplace_items (id, seller_id, title, price, category, type, photos, status) VALUES
    ('ea000000-0000-0000-0000-0000000000b2', 'ca000000-0000-0000-0000-0000000000f2', 'Bike',
     40, 'football', 'equipment', ARRAY['ca000000-0000-0000-0000-0000000000f2/bike.jpg'], 'sold');

SELECT pg_temp.expect('a conversation must be about an item that exists',
    $q$INSERT INTO public.conversations (context, marketplace_item_id, customer_id, owner_id)
       VALUES ('marketplace', gen_random_uuid(), 'ca000000-0000-0000-0000-0000000000f1',
        'ca000000-0000-0000-0000-0000000000f2')$q$,
    'insert or update on table "conversations" violates foreign key constraint "conversations_marketplace_item_id_fkey"');

DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.expect('a buyer opens a chat about an item',
    $q$INSERT INTO ids VALUES ('item_chat', public.start_marketplace_conversation(
        'ea000000-0000-0000-0000-0000000000b1'))$q$);
SELECT pg_temp.check('opening it again returns the same conversation',
    (public.start_marketplace_conversation('ea000000-0000-0000-0000-0000000000b1')
     = (SELECT id FROM ids WHERE name = 'item_chat'))::text,
    'true');
SELECT pg_temp.expect('a sold item cannot start a chat',
    $q$SELECT public.start_marketplace_conversation('ea000000-0000-0000-0000-0000000000b2')$q$,
    'This item has already been sold');
SELECT pg_temp.expect('an unknown item cannot start a chat',
    $q$SELECT public.start_marketplace_conversation(gen_random_uuid())$q$,
    'Item not found');
SELECT pg_temp.expect('the buyer writes to the seller',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'item_chat'), 'Are they still available?')$q$);

DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f2'); END $$;
SELECT pg_temp.expect('the seller cannot start a chat about their own item',
    $q$SELECT public.start_marketplace_conversation('ea000000-0000-0000-0000-0000000000b1')$q$,
    'You cannot start a chat about your own item');
SELECT pg_temp.check('the seller reads the message of the buyer',
    (SELECT string_agg(body, ', ') FROM public.messages
     WHERE conversation_id = (SELECT id FROM ids WHERE name = 'item_chat')),
    'Are they still available?');
SELECT pg_temp.check('the seller list shows the item, without a name',
    (SELECT subject || ' | ' || coalesce(other_name, '-') || ' | ' || is_owner || ' | ' || is_open
     FROM public.my_conversations('marketplace')),
    'Football boots | - | true | true');

DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-00000000000a'); END $$;
SELECT pg_temp.expect('a provider cannot contact a seller',
    $q$SELECT public.start_marketplace_conversation('ea000000-0000-0000-0000-0000000000b1')$q$,
    'Only customer accounts can contact sellers');

DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f3'); END $$;
SELECT pg_temp.check('another buyer cannot read the chat of the first one',
    (SELECT count(*)::text FROM public.messages
     WHERE conversation_id = (SELECT id FROM ids WHERE name = 'item_chat')),
    '0');
SELECT pg_temp.check('another buyer opens their own chat about the same item',
    (public.start_marketplace_conversation('ea000000-0000-0000-0000-0000000000b1')
     <> (SELECT id FROM ids WHERE name = 'item_chat'))::text,
    'true');

-- The item is sold: the chat that already existed goes on
RESET ROLE;
UPDATE public.marketplace_items SET status = 'sold' WHERE id = 'ea000000-0000-0000-0000-0000000000b1';
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f1'); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.check('the buyer opens the existing chat after the sale',
    (public.start_marketplace_conversation('ea000000-0000-0000-0000-0000000000b1')
     = (SELECT id FROM ids WHERE name = 'item_chat'))::text,
    'true');
SELECT pg_temp.expect('the buyer can still write after the sale',
    $q$INSERT INTO public.messages (conversation_id, body)
       VALUES ((SELECT id FROM ids WHERE name = 'item_chat'), 'See you tomorrow')$q$);
SELECT pg_temp.check('the buyer list shows the title of the sold item',
    (SELECT subject FROM public.my_conversations('marketplace')),
    'Football boots');

-- The seller deletes the item: its chats and messages go with it
DO $$ BEGIN PERFORM pg_temp.login('ca000000-0000-0000-0000-0000000000f2'); END $$;
SELECT pg_temp.expect('the seller deletes the item',
    $q$DELETE FROM public.marketplace_items WHERE id = 'ea000000-0000-0000-0000-0000000000b1'$q$);
RESET ROLE;
SELECT pg_temp.check('the chats of a deleted item are deleted',
    (SELECT count(*)::text FROM public.conversations
     WHERE marketplace_item_id = 'ea000000-0000-0000-0000-0000000000b1')
    || ' ' ||
    (SELECT count(*)::text FROM public.messages
     WHERE conversation_id = (SELECT id FROM ids WHERE name = 'item_chat')),
    '0 0');

ROLLBACK;
