-- #223: conversations about marketplace items (C13 + C5).
-- The chat was created before marketplace_items (#182), so its item column
-- had no foreign key. This migration links them, lets a buyer open a chat
-- with the seller of an item and shows the item in the list of conversations.

-- If the seller deletes the item, its conversations and messages go with it
ALTER TABLE public.conversations
    ADD CONSTRAINT conversations_marketplace_item_id_fkey
    FOREIGN KEY (marketplace_item_id) REFERENCES public.marketplace_items(id)
    ON DELETE CASCADE;

-- Opens the conversation of the logged-in buyer about an item, or returns the
-- one they already have. Only customers can contact a seller, never about
-- their own item, and only while the item is not sold (team decision). A
-- conversation that already exists can still be opened after the sale.
CREATE FUNCTION public.start_marketplace_conversation(p_item_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_seller uuid;
    v_status text;
    result_id uuid;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
    END IF;

    SELECT mi.seller_id, mi.status INTO v_seller, v_status
    FROM public.marketplace_items mi WHERE mi.id = p_item_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_seller = auth.uid() THEN
        RAISE EXCEPTION 'You cannot start a chat about your own item'
            USING ERRCODE = '23514';
    END IF;

    SELECT c.id INTO result_id
    FROM public.conversations c
    WHERE c.marketplace_item_id = p_item_id AND c.customer_id = auth.uid();
    IF FOUND THEN
        RETURN result_id;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.accounts
        WHERE id = auth.uid() AND account_type = 'customer'
    ) THEN
        RAISE EXCEPTION 'Only customer accounts can contact sellers'
            USING ERRCODE = '42501';
    END IF;
    IF v_status = 'sold' THEN
        RAISE EXCEPTION 'This item has already been sold' USING ERRCODE = '23514';
    END IF;

    -- Two calls at the same time: the second one returns the first conversation
    INSERT INTO public.conversations (context, marketplace_item_id, customer_id, owner_id)
    VALUES ('marketplace', p_item_id, auth.uid(), v_seller)
    ON CONFLICT (marketplace_item_id, customer_id) WHERE marketplace_item_id IS NOT NULL
    DO NOTHING
    RETURNING id INTO result_id;
    IF result_id IS NULL THEN
        SELECT c.id INTO result_id
        FROM public.conversations c
        WHERE c.marketplace_item_id = p_item_id AND c.customer_id = auth.uid();
    END IF;

    RETURN result_id;
END;
$$;

-- Same list as before; marketplace conversations now have the title of the
-- item as subject. Accounts have no name yet, so other_name stays empty for
-- them and the app shows "Seller" or "Buyer" with is_owner.
CREATE OR REPLACE FUNCTION public.my_conversations(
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
        coalesce(a.title, mi.title),
        CASE
            WHEN c.context = 'marketplace' THEN NULL
            WHEN c.owner_id = auth.uid() THEN fp.first_name
            ELSE ts.name
        END,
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
    LEFT JOIN public.marketplace_items mi ON mi.id = c.marketplace_item_id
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

REVOKE ALL ON FUNCTION public.start_marketplace_conversation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_marketplace_conversation(uuid) TO authenticated;
