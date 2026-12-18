-- #251: an invitation link adds another adult to a family group.
-- A member creates a token, shares the link, and the account that opens it
-- moves to the family group of the member. The token expires after 7 days and
-- can be used once: the link gives access to the data of the children.

CREATE TABLE public.family_invitations (
    token text PRIMARY KEY
        DEFAULT encode(extensions.gen_random_bytes(16), 'hex'),
    family_group_id uuid NOT NULL
        REFERENCES public.family_groups(id) ON DELETE CASCADE,
    created_by uuid NOT NULL
        REFERENCES public.accounts(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
    used_by uuid
        REFERENCES public.accounts(id) ON DELETE SET NULL,
    used_at timestamptz
);

CREATE INDEX family_invitations_family_group_id_idx
    ON public.family_invitations (family_group_id);

-- Only the two functions below use the table: no policies.
ALTER TABLE public.family_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.family_invitations FROM anon, authenticated;

-- Creates an invitation to the family group of the caller and returns its token
CREATE FUNCTION public.create_family_invitation()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_group_id uuid := public.my_family_group_id();
    v_token text;
BEGIN
    -- Company accounts and anonymous users have no family group
    IF v_group_id IS NULL THEN
        RAISE EXCEPTION 'Only family accounts can invite to a family';
    END IF;

    INSERT INTO public.family_invitations (family_group_id, created_by)
    VALUES (v_group_id, auth.uid())
    RETURNING token INTO v_token;

    RETURN v_token;
END;
$$;

-- Moves the caller to the family group of the invitation and returns its id
CREATE FUNCTION public.accept_family_invitation(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_old_group_id uuid := public.my_family_group_id();
    v_invitation public.family_invitations;
BEGIN
    IF v_old_group_id IS NULL THEN
        RAISE EXCEPTION 'Only family accounts can join a family';
    END IF;

    -- Locked, so two accounts cannot use the same link at the same time
    SELECT * INTO v_invitation
    FROM public.family_invitations
    WHERE token = p_token
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitation not found';
    END IF;
    IF v_invitation.used_at IS NOT NULL THEN
        RAISE EXCEPTION 'This invitation has already been used';
    END IF;
    IF v_invitation.expires_at < now() THEN
        RAISE EXCEPTION 'This invitation has expired';
    END IF;
    IF v_invitation.family_group_id = v_old_group_id THEN
        RAISE EXCEPTION 'You are already in this family';
    END IF;

    -- The profiles of the old family would be lost (team decision)
    IF EXISTS (
        SELECT 1 FROM public.family_profiles
        WHERE family_group_id = v_old_group_id
    ) THEN
        RAISE EXCEPTION 'Your family already has profiles';
    END IF;

    UPDATE public.family_group_members
    SET family_group_id = v_invitation.family_group_id
    WHERE account_id = auth.uid();

    UPDATE public.family_invitations
    SET used_by = auth.uid(), used_at = now()
    WHERE token = p_token;

    -- The old group has no profiles; it is deleted when nobody is left in it
    DELETE FROM public.family_groups g
    WHERE g.id = v_old_group_id
      AND NOT EXISTS (
          SELECT 1 FROM public.family_group_members m
          WHERE m.family_group_id = g.id
      );

    RETURN v_invitation.family_group_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_family_invitation() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_family_invitation(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_family_invitation() TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_family_invitation(text) TO authenticated;
