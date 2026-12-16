# Smart notifications for new activities (C1)

When a provider publishes an activity, the families interested in its category
receive a push notification on their phone. The text is short, in the
language of each family's app, and written by AI with a fixed template as a
fallback.

## Flow

1. A customer searches with a category filter. `useSaveSearchInterests`
   saves each category once with `save_search_interest()` (#159).
2. When a customer logs in and accepts the permission, the app gets an Expo
   push token and saves it with `register_push_token()` (#157, #158).
3. A provider publishes an activity. `useChangeActivityStatus` calls the
   `notify-new-activity` Edge Function without waiting for it: a failed
   notification never blocks the publication (#160).
4. The function finds the recipients, writes the texts, logs each
   notification and sends it through the Expo push service.

## Data (#158)

| Table / function | Use | Client access |
|---|---|---|
| `push_tokens` | Expo push tokens of each customer account (at most 5) | Own rows only |
| `search_interests` | Categories each customer has searched | Own rows only |
| `notification_log` | One row per notification sent | None |
| `register_push_token(p_token, p_platform)` | Saves or moves a token to the caller. Companies are refused | `authenticated` |
| `save_search_interest(p_category)` | Saves a category for the caller | `authenticated` |
| `notification_recipients(p_activity_id)` | Accounts, tokens and language to notify | `service_role` only |
| `claim_notifications(...)` | Logs the notification and returns who can receive it | `service_role` only |

A family is a recipient when:

- the activity is published;
- it searched the activity's category;
- it has a push token;
- its city is the activity's city, or it has no city;
- it has not been notified about this activity, nor about any other activity
  today (Europe/Madrid). At most one notification per family and day.

## Edge Function `notify-new-activity`

`POST` with `{ activityId }`. Only the provider who owns the activity can call
it, with their session.

| Status | Meaning |
|---|---|
| `SENT` | `sent` notifications were sent |
| `NO_RECIPIENTS` | Nobody to notify |

| Code | HTTP | Meaning |
|---|---|---|
| `invalid_request` | 400 | Invalid body or `activityId` is not a UUID |
| `unauthorized` | 401 | No valid session |
| `not_found` | 404 | The activity does not exist or is not the caller's |
| `method_not_allowed` | 405 | Not POST |
| `not_published` | 409 | The activity is not published |
| `send_failed` | 502 | The Expo push service failed |
| `internal_error` | 500 | Unexpected error |

### Rules

- **One LLM call** for all the languages of the recipients (ca, es, en),
  10 s timeout. Any failure (disabled, timeout, error, invalid answer) uses the
  template in `_shared/notification.ts`.
- **Validation:** title at most 65 characters and body at most 180. Links,
  e-mails, phone numbers and markup are rejected (`NOTIFICATION_PROMPT_VERSION`).
- **No duplicates:** `claim_notifications` inserts in `notification_log` with
  `ON CONFLICT DO NOTHING`, so two calls for the same activity never notify
  twice.
- **Expired tokens:** tokens that Expo answers with `DeviceNotRegistered`
  are deleted.
- **Logs:** only counts, the outcome and the latency. Never tokens, users or
  texts.

### Configuration

The same `LLM_*` secrets as `generate-profile`, plus:

| Secret | Default | Use |
|---|---|---|
| `NOTIFICATIONS_AI_ENABLED` | `true` | `false` always uses the template |
| `EXPO_ACCESS_TOKEN` | none | Only if push security is enabled in Expo |

The Android build needs `google-services.json` (Firebase). It is never
committed: EAS gets it from the file environment variable
`GOOGLE_SERVICES_JSON`.

## Accepted requests (#260)

When a provider accepts an enrolment request, the family gets a push and a
red dot. The full design is in [enrolments.md](enrolments.md#7-accepted-requests-push-and-dot-260).

- `useAnswerEnrolmentRequest` calls the `notify-enrolment-accepted` Edge
  Function after accepting, without waiting for it, like the publication.
- The text is a fixed template in the language of the family's app (no LLM):
  *La teva sol·licitud per a X s'ha acceptat.*
- It reuses `push_tokens`, `sendExpoPush` and `preferred_language`, but not
  `notification_log`: that table allows one notification per day, and an
  acceptance must never be dropped because a new activity was announced.
- Tapping it opens **Profile → Enrolments** (`useOpenNotification`, which
  also opens the activity of a new-activity notification).

## How to test locally

Push notifications need a real phone with a development build (not Expo Go
and not an emulator).

1. `npx supabase start` and, in another terminal,
   `npx supabase functions serve --env-file supabase/functions/.env`
   (add `NOTIFICATIONS_AI_ENABLED=false` to test without an LLM).
2. In `mobile/.env`, set `EXPO_PUBLIC_SUPABASE_URL` to the computer's LAN IP
   (`http://192.168.x.x:54321`). The phone must be on the same Wi-Fi.
3. `cd mobile && npx expo start --dev-client` and open the development build.
4. Register a customer, accept notifications and search for a category.
5. Log out, register a company, create an activity of that category and
   publish it. The notification should arrive on the phone.

Automated tests: `deno test --allow-env` in `supabase/functions`,
`supabase/tests/notifications.sql`, `supabase/tests/notify_new_activity.sql`,
`supabase/tests/enrolment_acceptance_notices.sql` and the Jest tests in
`mobile/src/features/notifications`.

## Pending

- The age of the children is not used to choose recipients.
- Interests do not store the searched city (decision in #158).
- Deep link to the activity (#161) and consent screen (#162).