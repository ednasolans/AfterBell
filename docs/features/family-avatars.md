# Family profile avatars and roles

Each member has a family role and an illustrated avatar. The role supplies a
starting hairstyle. Families can choose from ten hairstyles, five hair colors,
six skin tones, seven shirt colors and six backgrounds. New profiles use
AfterBell's turquoise shirt by default. Existing profiles start with the Other
role and its default avatar until a family member edits them.

Open Settings, then Family profiles, then Edit profile to add, replace or remove
a photo. Removing the photo shows the custom avatar again. The family list shows
the saved avatar and role beside each person's first name.

The migration adds the role and avatar settings to `family_profiles`. The app
stores an optional photo as a JPG, PNG or WebP data URL, capped at 1 MiB including
the encoding. The row's existing family membership policy controls access.
Saving the photo and profile together avoids leaving a separate file after a
profile is deleted, and the photo follows the member when their profile moves
to another family group. The app disables disk caching for the avatar photo.

## How to test

1. Open a family with an existing profile and check that its list shows Other
   and an illustrated avatar.
2. Create a member with a different role and customize the hairstyle, hair color,
   skin tone, shirt color and background. Save it and reopen the editor to verify the choices.
3. Edit the profile from Settings. Add a photo, save it and check the family
   list. Remove the photo and save again to restore the illustrated avatar.
4. Run `supabase/tests/family_profiles_rls.sql` against the local database to
   verify that a family can save avatar settings and that unrelated accounts
   and providers cannot read the profiles.
