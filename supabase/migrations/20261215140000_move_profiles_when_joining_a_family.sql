-- #251: the adult who joins a family brings their own family profiles.
-- Example: a mother and her son are in a group; the father, with his own
-- profile, opens her link, and the group has the father, the mother and the son.
-- Before, an account with profiles could not join.

CREATE OR REPLACE FUNCTION public.accept_family_invitation(p_token text)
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

    -- Its profiles belong to the other adults too: they cannot be taken away
    IF EXISTS (
        SELECT 1 FROM public.family_group_members
        WHERE family_group_id = v_old_group_id
          AND account_id <> auth.uid()
    ) THEN
        RAISE EXCEPTION 'You already share a family with another adult';
    END IF;

    -- The profiles move with their favourites and enrolment requests, which
    -- point to the profile and not to the group
    UPDATE public.family_profiles
    SET family_group_id = v_invitation.family_group_id
    WHERE family_group_id = v_old_group_id;

    -- One review per family and activity: when both families reviewed the
    -- same activity, the review of the family that is joined is kept
    UPDATE public.activity_reviews r
    SET family_group_id = v_invitation.family_group_id
    WHERE r.family_group_id = v_old_group_id
      AND NOT EXISTS (
          SELECT 1 FROM public.activity_reviews other
          WHERE other.family_group_id = v_invitation.family_group_id
            AND other.activity_id = r.activity_id
      );

    -- The town is kept when the family that is joined has none yet
    UPDATE public.family_groups new_group
    SET city = old_group.city, location = old_group.location
    FROM public.family_groups old_group
    WHERE new_group.id = v_invitation.family_group_id
      AND old_group.id = v_old_group_id
      AND new_group.city IS NULL
      AND old_group.city IS NOT NULL;

    UPDATE public.family_group_members
    SET family_group_id = v_invitation.family_group_id
    WHERE account_id = auth.uid();

    UPDATE public.family_invitations
    SET used_by = auth.uid(), used_at = now()
    WHERE token = p_token;

    -- Nobody and nothing is left in the old group
    DELETE FROM public.family_groups WHERE id = v_old_group_id;

    RETURN v_invitation.family_group_id;
END;
$$;
