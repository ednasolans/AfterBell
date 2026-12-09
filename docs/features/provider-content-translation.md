# Provider description translation

Issue #168 translates the approved provider description in the customer activity detail. The app shows the original description while it asks `translate-provider-description` for the active language. It keeps the original if translation is unavailable or the description returned by the function belongs to a newer publication.

The Edge Function authenticates the caller and reads the current description through `public_approved_provider_profiles()`. It sends only that description and the target language to the model. The same call handles descriptions already in the target language because approved profiles can contain manually edited text with no source language recorded.

The service role reads and inserts in `content_translations`, keyed by provider, target locale and a hash of the approved description and prompt version. A cached hit skips the LLM. A changed description uses a different key, and deleting the provider profile removes its cache entries.

For a local check, apply the migration, serve the Edge Function with the existing `LLM_*` secrets, and open the same provider in two languages. To verify the server cache independently of the app cache, invoke the function twice with the same provider and locale and check that only the first request reaches the model. The Deno tests cover this with a fake LLM. The SQL test checks table privileges.
