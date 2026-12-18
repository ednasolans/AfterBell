CREATE TYPE public.family_profile_role AS ENUM (
    'father', 'mother', 'son', 'daughter', 'other'
);

CREATE TYPE public.family_avatar_hairstyle AS ENUM (
    'short', 'side_part', 'bob', 'long', 'curly',
    'bun', 'ponytail', 'braids', 'mohawk', 'shaved'
);

CREATE TYPE public.family_avatar_hair_color AS ENUM (
    'black', 'brown', 'blonde', 'red', 'gray'
);

CREATE TYPE public.family_avatar_background AS ENUM (
    'lavender', 'blue', 'green', 'peach', 'pink', 'yellow'
);

CREATE TYPE public.family_avatar_skin_tone AS ENUM (
    'very_light', 'light', 'medium_light', 'medium', 'medium_dark', 'dark'
);

-- Keep the optional thumbnail on the RLS-protected profile. It moves with the
-- profile when a family joins another and is deleted with the profile.
ALTER TABLE public.family_profiles
    ADD COLUMN role public.family_profile_role NOT NULL DEFAULT 'other',
    ADD COLUMN avatar_hairstyle public.family_avatar_hairstyle,
    ADD COLUMN avatar_hair_color public.family_avatar_hair_color NOT NULL DEFAULT 'brown',
    ADD COLUMN avatar_background public.family_avatar_background NOT NULL DEFAULT 'lavender',
    ADD COLUMN avatar_skin_tone public.family_avatar_skin_tone NOT NULL DEFAULT 'medium_light',
    ADD COLUMN avatar_photo text,
    ADD CONSTRAINT family_profiles_avatar_photo_valid CHECK (
        avatar_photo IS NULL OR (
            octet_length(avatar_photo) <= 1048576
            AND avatar_photo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'
        )
    );

GRANT INSERT (role, avatar_hairstyle, avatar_hair_color, avatar_background, avatar_skin_tone, avatar_photo),
      UPDATE (role, avatar_hairstyle, avatar_hair_color, avatar_background, avatar_skin_tone, avatar_photo)
ON public.family_profiles TO authenticated;
