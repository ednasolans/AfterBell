# Interface language

Issue #164 sets up Catalan, Spanish and English with i18next, react-i18next and Expo Localization. The app uses the account's saved preference first, then the first supported language from the device's locale list, then English.

Customers can choose a language in the Settings screen, opened from the Profile tab. Providers can choose it on their home screen. The choice lives in the signed-in user's Supabase Auth profile as `user_metadata.preferred_language`. It is a display preference. Supabase publishes the updated session after saving, and the root language provider applies it to mounted screens. A failed save keeps the current language and lets the user retry.

The resource files are in `mobile/src/lib/i18n/locales/`. Issue #165 moves interface copy into these catalogs, including navigation, accessibility labels, form validation, and confirmation dialogs. Components translate labels during rendering, so a change of language updates mounted screens. Category names and the language of AI-generated content have their own issues.

To verify manually, switch among the three languages from either account area. Check that the selected option and visible labels update immediately. Close and reopen the app, then sign out and back in to verify that the choice follows the account.

For each language, open an activity form and check its navigation labels, weekday names and validation messages. Open a confirmation dialog from the activities list and verify it uses the selected language. Catalog tests check that all three files have the same keys and interpolation parameters.
