CREATE TYPE public.family_avatar_shirt_color AS ENUM (
    'purple', 'blue', 'green', 'pink', 'red', 'yellow'
);

ALTER TABLE public.family_profiles
    ADD COLUMN avatar_shirt_color public.family_avatar_shirt_color NOT NULL DEFAULT 'purple';

GRANT INSERT (avatar_shirt_color), UPDATE (avatar_shirt_color)
ON public.family_profiles TO authenticated;
