# Family data RLS review (#198)

Reviewed on 18 December 2026 on the C8 branch, with the delivered `main` at `1e2c1b4`.

## Scope and method

The audit used an isolated local Supabase CLI project initialized with all the delivered migrations. The PostgreSQL catalog was inspected for row-level security, policies, table and column privileges and executable security-definer functions. Tests use synthetic families and providers, authenticate through the local Auth API where needed and verify both allowed and denied operations.

All 31 public application tables have RLS enabled. The catalog contained 50 policies on public tables and nine policies on Storage objects. No application table granted anonymous data access. The eleven internal tables for caches, quotas, notifications, invitations and acceptance notices denied direct data access to authenticated accounts, including column privileges.

## Reviewed data

| Tables or storage | Expected access | Evidence |
| --- | --- | --- |
| `accounts`, `family_groups`, `family_group_members`, `family_profiles` | Own account and family members only. Names, birth dates, interests, role, location and private profile avatars remain protected. | `family_profiles_rls.sql`, `family_date_of_birth.sql`, `family_profile_delete.sql`, `locations.sql`, `family_data_rls_audit.sql` |
| `family_invitations` | Direct app access denied. Only an authenticated family account can use the constrained invitation RPCs. Existing members cannot take shared profiles to another family. | `family_invitations.sql`, including private avatar access after joining and denial after an attempted token reuse |
| `favourites`, `enrolment_requests`, `payments`, `enrolment_acceptance_notices` | Family-specific favourites, requests and payments limited to the authorized requester/provider, and payment and notification writes through constrained server operations. | `favourites.sql`, `enrolment_requests.sql`, `enrolment_dates.sql`, `payments.sql`, `payment_preparation.sql`, `payment_webhook.sql`, `enrolment_acceptance_notices.sql`, `enrolment_concurrency.sh` |
| `conversations`, `messages` | Only participants can access conversations or send messages, with conversation status and ownership enforced. | `chat.sql`, including a different family, a different provider and a partner who is not a participant |
| `activity_reviews`, `activity_review_photos` | Reviews and their visible photo rows can be read by authorized catalogue users. Only the author can change the review. Private author and family identifiers are withheld. | `activity_reviews.sql`, `family_data_rls_audit.sql` |
| `marketplace_items`, public Storage buckets (`marketplace-photos`, `review-photos`, `activity-photos`) | Published catalogue content is shared by design, while writes and deletes in Storage are limited to the appropriate owner/author. Private family profile images stay in `family_profiles` under its RLS. | `marketplace_items.sql`, `marketplace_search.sql`, `activity_reviews.sql`, `activity_photos.sql`, `family_profiles_rls.sql` |
| `push_tokens`, `search_interests`, `notification_log` | Account-scoped tokens and interests; internal notification log unavailable to app accounts. | `notifications.sql`, `notify_new_activity.sql`, `family_data_rls_audit.sql` |
| `search_summary_cache`, `search_summary_requests`, `ai_recommendation_cache`, `ai_recommendation_requests`, `listing_ai_cache`, `listing_ai_requests`, `photo_background_requests`, `content_translations` | Internal cache and rate-limit data cannot be read or changed directly by clients. Personalized recommendations are scoped to the caller's family. | `ai_recommendations.sql`, `listing_ai.sql`, `photo_background.sql`, `content_translations.sql`, `recommendations.sql`, `recommendations_endpoint.sh`, `family_data_rls_audit.sql` |
| `activities`, `addresses`, `categories`, `languages`, `technical_sheets`, `provider_profiles` | Catalogue data shared according to publication and ownership rules. Provider drafts and private technical sheets remain owner-only; approved public information is available through the existing RPCs. | `activity_publication.sql`, `activity_language_save.sql`, `categories.sql`, `provider_contacts.sql`, `provider_profile_review.sql`, `provider_profiles_rls.sql` and catalogue tests |

The provider enrolment RPCs expose only the information needed for managing their own requests. The accepted-profile helper returns first name and calculated age for accepted enrolments in the provider's own activity. Tests verify that another provider cannot call it for that activity and that even the authorized provider cannot read the underlying profile rows.

The public photo buckets are an existing product decision for published review, marketplace and activity content. RLS governs metadata and writes, while public object URLs can be fetched outside the app. A private profile avatar is never stored in these buckets. The audit verifies the access controls and does not determine the contents of user-uploaded public images.

## Finding and correction

The original `activity_reviews` policy allowed any logged-in reader of a published activity to select all review columns. This included `author_id` and `family_group_id`, despite the anonymous review display. The identifiers could correlate reviews written by the same family.

Migration `20261218140000_protect_review_family_identifiers.sql` limits SELECT privileges to the public review columns. The existing list and personal-review RPCs retain SECURITY INVOKER and RLS. A membership helper returns only whether the review belongs to the caller's family. The author/family IDs are therefore unavailable to direct app queries, while the review list, rating aggregates, editing, photo ownership and family invitations continue to work. The generated database types include the new helper.

The audit also corrected existing test fixtures that assumed distinct creation times inside a single transaction or omitted required category translations. The concurrency test's output filter was made compatible with the macOS version of grep. These changes make the tests deterministic without weakening their assertions or changing the related application policies.

## Verification

All tests were run exclusively against the isolated audit database:

- 38 SQL scripts passed, including 772 printed `ok` assertions and additional assertions inside SQL blocks that fail with exceptions.
- The enrolment concurrency script passed.
- All 33 recommendations endpoint checks passed with local Auth sessions, including rejection of anonymous and provider access, family isolation and attempts to select another family's active profile.
- All 2,107 mobile Jest tests passed, TypeScript passed, and lint reported zero errors and five existing warnings.

To reproduce the database checks, apply the migrations to a fresh local Supabase test instance and execute the SQL files in `supabase/tests/` and `supabase/test/` with `psql -X -v ON_ERROR_STOP=1`. Check the printed results for `FAIL` as some scripts report their assertions as text. The two shell tests require real local connections and the recommendations function must be served. Use the actual container name and API port of the test instance.

The delivered schema has been reviewed and the review-identifier regression is covered by tests. The new migration and tests must be included in the C8 pull request and applied with the other migrations on deployment.
