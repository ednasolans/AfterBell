-- #223: conversations and messages of the chat (C13).
-- A conversation is about an enrolment request (family and provider) or a
-- marketplace item (buyer and seller), and only its two accounts can read it
-- and write in it. Conversations are opened through functions; messages are
-- inserted directly, so Supabase Realtime can send them to the other side.

-- ============================================================
-- 1. CONVERSATIONS
-- ============================================================

CREATE TABLE public.conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    context text NOT NULL CHECK (context IN ('enrolment', 'marketplace')),
    enrolment_request_id uuid UNIQUE
        REFERENCES public.enrolment_requests(id) ON DELETE CASCADE,
    -- The foreign key to marketplace_items is added when that table exists (#182)
    marketplace_item_id uuid,
    -- The account that made the request, or the buyer
    customer_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
    -- The provider of the activity, or the seller
    owner_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_message_at timestamptz,
    CONSTRAINT conversations_one_context CHECK (
        (context = 'enrolment' AND enrolment_request_id IS NOT NULL AND marketplace_item_id IS NULL)
        OR (context = 'marketplace' AND marketplace_item_id IS NOT NULL AND enrolment_request_id IS NULL)
    ),
    CONSTRAINT conversations_two_accounts CHECK (customer_id <> owner_id)
);

-- One conversation per buyer and item
CREATE UNIQUE INDEX conversations_marketplace_unique
    ON public.conversations(marketplace_item_id, customer_id)
    WHERE marketplace_item_id IS NOT NULL;
CREATE INDEX conversations_by_customer_idx ON public.conversations(customer_id);
CREATE INDEX conversations_by_owner_idx ON public.conversations(owner_id);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read conversations" ON public.conversations
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) IN (customer_id, owner_id));
-- No direct INSERT/UPDATE/DELETE: conversations are opened with
-- start_enrolment_conversation, and last_message_at is kept by a trigger.
REVOKE ALL ON public.conversations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.conversations TO authenticated;

-- ============================================================
-- 2. HELPERS
-- ============================================================

-- SECURITY DEFINER so the policies of messages do not depend on the policies
-- of conversations
CREATE FUNCTION public.is_conversation_participant(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.conversations c
        WHERE c.id = p_conversation_id
          AND auth.uid() IN (c.customer_id, c.owner_id)
    );
$$;

-- An enrolment conversation accepts messages only while its request is
-- pending or accepted (team decision); after that it can still be read.
CREATE FUNCTION public.is_conversation_open(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.conversations c
        LEFT JOIN public.enrolment_requests er ON er.id = c.enrolment_request_id
        WHERE c.id = p_conversation_id
          AND (c.context = 'marketplace' OR er.status IN ('pending', 'accepted'))
    );
$$;

-- ============================================================
-- 3. MESSAGES
-- ============================================================

CREATE TABLE public.messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL
        REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id uuid NOT NULL DEFAULT auth.uid()
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    body text NOT NULL CHECK (
        body = btrim(body) AND char_length(body) BETWEEN 1 AND 2000
    ),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_by_conversation_idx
    ON public.messages(conversation_id, created_at);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read messages" ON public.messages
    FOR SELECT TO authenticated
    USING (public.is_conversation_participant(conversation_id));
CREATE POLICY "Participants send messages" ON public.messages
    FOR INSERT TO authenticated
    WITH CHECK (
        sender_id = (SELECT auth.uid())
        AND public.is_conversation_participant(conversation_id)
        AND public.is_conversation_open(conversation_id)
    );
-- Messages cannot be edited or deleted. The app sends only the conversation
-- and the text: the sender and the time are always set by the database.
REVOKE ALL ON public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.messages TO authenticated;
GRANT INSERT (conversation_id, body) ON public.messages TO authenticated;

-- Keeps the time of the last message, to sort the list of conversations
CREATE FUNCTION public.touch_conversation_last_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.conversations
    SET last_message_at = NEW.created_at
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER messages_touch_conversation AFTER INSERT ON public.messages
    FOR EACH ROW EXECUTE FUNCTION public.touch_conversation_last_message();

-- New messages are sent to the participants with Supabase Realtime, which
-- applies the policies above to each subscriber
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- ============================================================
-- 4. FUNCTIONS
-- ============================================================

-- Opens the conversation of an enrolment request, or returns the one it
-- already has. Only the account that made the request and the provider of the
-- activity can open it, and only while the request is pending or accepted.
CREATE FUNCTION public.start_enrolment_conversation(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_customer uuid;
    v_provider uuid;
    v_status text;
    result_id uuid;
BEGIN
    SELECT er.customer_id, a.provider_id, er.status
    INTO v_customer, v_provider, v_status
    FROM public.enrolment_requests er
    JOIN public.activities a ON a.id = er.activity_id
    WHERE er.id = p_request_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
    END IF;
    IF auth.uid() IS NULL OR auth.uid() NOT IN (v_customer, v_provider) THEN
        RAISE EXCEPTION 'Not a participant of this request' USING ERRCODE = '42501';
    END IF;

    SELECT c.id INTO result_id
    FROM public.conversations c WHERE c.enrolment_request_id = p_request_id;
    IF FOUND THEN
        RETURN result_id;
    END IF;

    IF v_status NOT IN ('pending', 'accepted') THEN
        RAISE EXCEPTION 'Only pending or accepted requests can start a chat'
            USING ERRCODE = '23514';
    END IF;

    -- Two calls at the same time: the second one returns the first conversation
    INSERT INTO public.conversations (context, enrolment_request_id, customer_id, owner_id)
    VALUES ('enrolment', p_request_id, v_customer, v_provider)
    ON CONFLICT (enrolment_request_id) DO NOTHING
    RETURNING id INTO result_id;
    IF result_id IS NULL THEN
        SELECT c.id INTO result_id
        FROM public.conversations c WHERE c.enrolment_request_id = p_request_id;
    END IF;

    RETURN result_id;
END;
$$;

-- The conversations of the logged-in account, most recent first, with what
-- the list needs: the other side, the subject and the last message.
-- The other side of an enrolment conversation is the first name of the family
-- profile (for the provider) or the name of the provider (for the family).
-- Marketplace subjects and names are added with the marketplace (#182).
CREATE FUNCTION public.my_conversations(
    p_context text DEFAULT NULL,
    p_limit integer DEFAULT 20,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    id uuid,
    context text,
    enrolment_request_id uuid,
    marketplace_item_id uuid,
    subject text,
    other_name text,
    is_owner boolean,
    is_open boolean,
    last_message text,
    last_message_sender_id uuid,
    last_message_at timestamptz,
    created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        c.id,
        c.context,
        c.enrolment_request_id,
        c.marketplace_item_id,
        a.title,
        CASE WHEN c.owner_id = auth.uid() THEN fp.first_name ELSE ts.name END,
        c.owner_id = auth.uid(),
        c.context = 'marketplace' OR er.status IN ('pending', 'accepted'),
        lm.body,
        lm.sender_id,
        c.last_message_at,
        c.created_at
    FROM public.conversations c
    LEFT JOIN public.enrolment_requests er ON er.id = c.enrolment_request_id
    LEFT JOIN public.activities a ON a.id = er.activity_id
    LEFT JOIN public.family_profiles fp ON fp.id = er.family_profile_id
    LEFT JOIN public.technical_sheets ts ON ts.provider_id = c.owner_id
    LEFT JOIN LATERAL (
        SELECT m.body, m.sender_id
        FROM public.messages m
        WHERE m.conversation_id = c.id
        ORDER BY m.created_at DESC, m.id DESC
        LIMIT 1
    ) lm ON true
    WHERE auth.uid() IN (c.customer_id, c.owner_id)
      AND (p_context IS NULL OR c.context = p_context)
    ORDER BY coalesce(c.last_message_at, c.created_at) DESC, c.id
    LIMIT greatest(1, least(coalesce(p_limit, 20), 100))
    OFFSET greatest(0, coalesce(p_offset, 0));
$$;

REVOKE ALL ON FUNCTION public.is_conversation_participant(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_conversation_open(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_conversation_last_message() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_enrolment_conversation(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.my_conversations(text, integer, integer) FROM PUBLIC, anon, authenticated;
-- The policies of messages call the two helpers as the logged-in user
GRANT EXECUTE ON FUNCTION public.is_conversation_participant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_enrolment_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_conversations(text, integer, integer) TO authenticated;
