# Feature guide: enrolment requests (C9)

Families ask for a place in an activity, and the provider accepts or rejects the request. This guide explains the backend (#117), the customer screens (#118), the provider screens (#119) and the decisions behind them.

## 1. Rules

- A request is for **one family profile**. A family that wants two children in an activity sends two requests, and each one is accepted or rejected on its own (team decision).
- Only **published** activities that have **not finished** accept requests.
- The family profile must belong to the family that sends the request.
- A profile can have only **one active request** (pending or accepted) per activity. After a rejection or a cancellation it can ask again.
- A **full** activity does not accept new requests (team decision): a pending request that can never be accepted would only confuse the family. When someone cancels, the place is free again.
- **One participant per accepted request.** Accepting checks the places inside a transaction that locks the activity row, so two simultaneous acceptances can never go over the maximum.
- Statuses: `pending` → `accepted` or `rejected` (provider); `pending` or `accepted` → `cancelled` (family, which frees the place). Any other change is rejected.
- A **paid** enrolment cannot be cancelled from the app (team decision, #175): the family talks to the provider. See [payments.md](payments.md).

### No limit of participants

An activity can have no limit, but only on purpose (team decision): `max_participants` is empty only when `unlimited_participants` is `true`. The flag is `false` by default, so forgetting the maximum is rejected instead of meaning "no limit" (`activities_participant_limit_is_explicit`). Existing activities keep their limit. The form has a "No limit of participants" switch (#119).

## 2. API

Requests cannot be written directly: every change goes through these functions, called with `supabase.rpc`. They check who is calling with `auth.uid()`.

| Function | Who | What it does |
|---|---|---|
| `send_enrolment_request(p_activity_id, p_family_profile_id, p_message?)` | Family | Creates a pending request and returns its id. The message is optional (max 1000). |
| `cancel_enrolment_request(p_request_id)` | Family | Cancels a pending or accepted request. |
| `my_enrolment_requests(p_limit?, p_offset?)` | Family | Its requests, newest first, with the activity title, its category and photo (#259), whether it is still available, its price and period, its start and end dates (`NULL` for whole-year activities, #257), the profile name, the status and when it was paid (`paid_at`, #176). |
| `accept_enrolment_request(p_request_id)` | Provider | Accepts a pending request if there are places. |
| `reject_enrolment_request(p_request_id)` | Provider | Rejects a pending request. |
| `provider_enrolment_requests(p_activity_id?, p_status?, p_limit?, p_offset?)` | Provider | Requests for its activities, pending first, optionally for one activity or one status, with when each one was paid (`paid_at`, #176) and the category and photo of the activity (#259). |
| `activity_capacity(p_activity_id)` | Anyone | `max_participants`, `taken_places` and `available_places` (both limits empty when there is no limit). |
| `provider_activity_capacities()` | Provider | The same for every activity of the provider, with its title, in one call (#119). |

Lists return 20 rows by default and 100 at most.

**What the provider sees** (team decision): the first name and age of the profile (`family_profile_age`, calculated from the date of birth) and the email of the family, so the provider can contact them. Only for requests to its own activities.

**What the family sees:** `activity_available` is `false` when the activity has been unpublished or has finished, so the list can say so instead of hiding the request.

### Errors

| Message | When |
|---|---|
| `This activity is not available for enrolment` | Not published, finished or not found |
| `This family profile already has a request for this activity` | The profile already has a pending or accepted request |
| `This activity is full` | No places left when sending |
| `There are no places left in this activity` | No places left when accepting |
| `Family profile is not accessible` | The profile belongs to another family |
| `Only customer accounts can request enrolment` | A provider tries to send a request |
| `Only pending requests can be accepted` / `rejected` | Wrong status change |
| `Only pending or accepted requests can be cancelled` | Wrong status change |
| `A paid enrolment cannot be cancelled` | The family cancels an enrolment it has paid (#176) |
| `Not the activity provider` / `Not the requesting customer` | The request belongs to someone else |
| `There are already N accepted participants` | The provider lowers the maximum below the accepted participants (#119, team decision) |

## 3. Files

| File | Content |
|---|---|
| `…_create_sprint2_tables.sql`, `…_enrolments_publication_and_capacity.sql` | (C11) The table, its RLS and the first version of the functions. |
| `…_make_participant_limit_explicit.sql` | `unlimited_participants` and the explicit limit. |
| `…_enrolment_request_rules.sql` | The rules above and the clear messages. |
| `…_list_enrolment_requests.sql` | `my_enrolment_requests` and `provider_enrolment_requests`. |
| `…_enrolment_requests_with_activity_photo.sql` | Both lists also return `activity_category` and `activity_photo_path` (#259). |
| `…_provider_capacities_and_limit_check.sql` | `provider_activity_capacities` and the trigger that keeps the maximum above the accepted participants (#119). |
| `…_add_dates_to_my_enrolment_requests.sql` | `my_enrolment_requests` also returns the dates of the activity (#257). |

## 4. Tests

- `supabase/tests/enrolment_requests.sql`: every rule, status change and permission, the places and the lists (40 checks, rolled back). Run it as its header explains.
- `supabase/tests/provider_capacities.sql`: the places of each activity of the provider, who can read them, and every way of changing the maximum (12 checks, rolled back).
- `supabase/tests/enrolment_dates.sql`: the dates of a temporary and a whole-year activity in the family's list, and that a family only reads its own requests (5 checks, rolled back).
- `supabase/tests/enrolment_concurrency.sh`: two sessions accept the last place at the same time and only one gets it. It needs two connections, so it commits its own data and deletes it at the end.

## 5. Customer screens (#118)

The code lives in `mobile/src/features/enrolments/`. The activity detail (catalog feature) gets the enrolment part through `renderFooter`, so the two features do not import each other: the screen `app/(customer)/activities/[id].tsx` joins them.

- **Activity detail:** shows the enrolled people and the places left, the family's requests for this activity with their status, and *Request enrolment*. The button is replaced by a message when the activity has finished or is full, when every profile already has a request, or when the family has no profiles (with a link to add one).
- **Request form:** opens under the button, without leaving the detail. The family chooses one or more profiles (only those without an active request) and can write a message. One request is sent per profile; if one fails, the ones sent before are kept and the error is shown.
- **Second confirmation (#217):** *Send request* first checks the form. If it is valid, a dialog asks *Send the request of Anna and Pau for Swimming?* and, when the activity is not free, adds the price and that it is paid in the app once the provider accepts. Nothing is sent until the family taps *Send*; *Cancel* keeps the form as it is. On the phone it is an `Alert`; on the web, where `Alert.alert` ignores its buttons, it is the browser's `confirm` (`lib/confirm.ts`).
- **Requests** (the **Requests** tab of the **Profile**, see [profile.md](profile.md)): the requests that are pending, rejected or cancelled, with their activity, profile, date and status, *No longer available* for activities that were unpublished or finished, and *Cancel request* with a confirmation for pending ones. It reloads when the family comes back to the screen and with pull to refresh.
- **Enrolments** (#257, the **Enrolments** tab of the **Profile**): when the provider accepts a request it moves from *Requests* to *Enrolments*. Both tabs are `MyEnrolmentRequestsList` with a different `section`, so they share one query, the loading, error and empty states and the actions. Each card shows the activity, profile, dates (*All year round* when it has none), price, the payment (*Pay*, *Free* or *Paid on …*, see [payments.md](payments.md)), the chat, *Review* and *Cancel request* while it is not paid. Its state (`getEnrolmentState`) has a colour on the left edge of the card and a badge with an icon and a text:

  | State | Colour (palette role) | When |
  |---|---|---|
  | Pending payment | amber (`warning`, `warningSoft`) | Accepted and not paid. |
  | Active | green (`success`, `successSoft`) | Paid, or the activity is free, and it has not ended. |
  | Expired | grey (`textMuted`, `surfaceMuted`) | The end date of the activity has passed, paid or not. |

  The colours are roles of both palettes, so they also work in dark mode.
- **Statuses** have an icon and a text, so they do not rely on colour alone.
- **Errors:** only the messages written for the family are shown (`enrolmentErrors.ts`); anything else becomes a generic text.

| File | Content |
|---|---|
| `types.ts` | Statuses and labels, enrolment states (`ENROLMENT_STATES`) and labels, `EnrolmentRequest`, `EnrolmentProfile`, the form. |
| `enrolmentRules.ts` | Whether an activity accepts requests (finished, full), which profiles can still ask, `formatNameList` ("Anna, Pau and Marc") for the confirmation, the payment state of a request (`getPaymentState`), and whether a request is an enrolment and its state (`isEnrolment`, `getEnrolmentState`). |
| `validation.ts` | At least one profile, message up to 1000 characters. |
| `enrolmentErrors.ts` | Which errors are shown to the family. |
| `api/` | `fetchEnrolmentProfiles`, `fetchMyEnrolmentRequests`, `sendEnrolmentRequests`, `cancelEnrolmentRequest`. |
| `hooks/` | Queries, mutations and the form state. |
| `components/` | `RequestEnrolment`, `EnrolmentRequestForm`, `MyEnrolmentRequestsList`, `EnrolmentStatusBadge`, `EnrolmentStateBadge`, `EnrolmentPayment`, `PaidBadge`. |

`isFinished` moved from the catalog to `lib/activity.ts`, because both features need it.

## 6. Provider screens (#119)

The provider part also lives in `features/enrolments/`. The list of activities (activities feature) gets the counter through `renderCardFooter`; the screen `app/(provider)/activities/index.tsx` joins the two features.

- **Enrolment requests** (`/requests`, a card on the provider home): every request received, pending first. Each one shows the first name and age of the profile, the activity with its places ("8 / 12" or "3 (no limit)"), the email of the family, the date, the message, the status and, when it is paid, *Paid on …* (see [payments.md](payments.md)).
- **Filters** by status (All by default) and by activity, as chips. Filtering by an activity shows its places on top ("Places taken: 8 / 12 · Full").
- **Accept / Reject** only for pending requests, after a confirmation. When the activity is full, *Accept* is disabled and the card says why; *Reject* still works. If the last place was taken in the meantime, the message of the server is shown.
- **After answering**, the request and the counter change at once in the cache (`useAnswerEnrolmentRequest`), and then everything is read again in the background, without a loading screen. Changing a filter keeps the current list on screen while the new one loads.
- **My activities:** each card shows "Places: 8 / 12" (and *Full*). Pressing it opens the requests filtered by that activity.
- Loading, empty ("No requests match these filters" when filtering) and error states with *Try again*; pull to refresh; it reloads when the provider comes back to the screen.

| File | Content |
|---|---|
| `api/fetchReceivedEnrolmentRequests.ts`, `toReceivedEnrolmentRequest.ts` | The received requests, with the filters. |
| `api/fetchActivityPlaces.ts` | `provider_activity_capacities`. |
| `api/answerEnrolmentRequest.ts` | Accept or reject. |
| `enrolmentRules.ts` | `formatPlaces`, `isFullActivity`, `formatProfileAge`. |
| `hooks/useReceivedEnrolmentRequests.ts`, `useActivityPlaces.ts`, `useAnswerEnrolmentRequest.ts` | Queries and the mutation that updates the cache. |
| `components/ReceivedRequestsList.tsx`, `ActivityPlacesCounter.tsx` | The screen and the counter of the cards. |

### Maximum participants in the activity form

- **No limit of participants** is a switch next to the maximum. When it is on, the field is hidden and the activity is saved with `unlimited_participants = true` and no maximum. A saved activity without maximum opens with the switch on.
- The maximum cannot be lower than the accepted participants: the trigger `activities_participant_limit_above_accepted` rejects it with `There are already N accepted participants`, and the form shows that message.

### Activity photo in the cards (#259)

Every request card, for the family and for the provider, shows a small photo of the activity on the left (`ActivityThumbnail`, 64 × 64). It is the photo chosen by the provider (#258) or, without one, the image of the category. The rest of the card is next to it.

| Decision | Alternatives considered | Why |
|---|---|---|
| **A small photo on the left** | A wide photo on top, like the activity cards | These are lists to manage requests, not to discover activities: a provider with many requests would have to scroll much more. |
| **Grey photo when the activity is no longer available** (family side) | The same photo | Team decision: together with the red text, the family sees at once which requests are about activities that have finished or were unpublished. It uses the `grayscale` filter of React Native (iOS, Android and web). |
| **The lists return the category and the photo** | Reading the activities in another query | The family cannot read activities that are no longer published, and one query keeps the list fast. |

Tests: `supabase/tests/activity_photos.sql` (both lists return the category and the photo; permissions unchanged), `ActivityThumbnail.test.tsx`, `MyEnrolmentRequestsList.test.tsx`, `ReceivedRequestsList.test.tsx` and the API tests (`activityPhotoPath` is `null` without a photo).

## 7. Accepted requests: push and dot (#260)

When the provider accepts a request, the family gets a push *Your request for X was accepted* once, and a red dot on the **Profile** icon of the bottom bar and on the **Enrolments** tab of the profile. The dot clears when the family opens *Enrolments*; tapping the push opens it.

- **What the family was told and has seen** is in `enrolment_acceptance_notices` (`notified_at`, `seen_at`, one row per request), not in `enrolment_requests`: updating that table would move its `updated_at` through the trigger `enrolment_touch_updated_at`. The table has no privileges for the app and RLS without policies; only the functions below use it. Requests accepted before #260 got a row with both dates, so they show no dot and send no push.
- `unseen_enrolments_count()` (family): accepted requests without `seen_at`. `useUnseenEnrolments` reads it every minute and when the app returns to the foreground.
- `mark_enrolments_seen()` (family): called by `useMarkEnrolmentsSeen` while *Enrolments* is selected and the profile is on screen (`useIsFocused`). It also reloads the list, so the new enrolment is there. If it fails it is not retried in a loop.
- `claim_enrolment_acceptance_notification(request, provider)` (secret key only): sets `notified_at` with `INSERT … ON CONFLICT DO UPDATE … WHERE notified_at IS NULL` and returns the devices of the family only the first time. The push is sent once even if the provider's app calls the function twice. It returns nothing when the request is not accepted or not of that provider.
- **`notify-enrolment-accepted`** (Edge Function): checks the session, claims the push with the caller as provider, writes the text in the language of each device (ca, es or en, English when unknown; titles over 80 characters are cut) and sends it with `sendExpoPush`. Tokens of uninstalled apps are deleted. The data of the push is `{ type: "enrolment_accepted", requestId, url }`.
- The provider's app calls it from `useAnswerEnrolmentRequest` after accepting, without waiting: a failed push never fails the answer. `notifyEnrolmentAccepted` lives in this feature, so it does not import from `notifications`.
- The dot is `components/NotificationDot.tsx`. `SegmentedControl` options take a `dotLabel`, which is also read by screen readers (*Enrolments, New enrolments*); the Profile tab gets the same text in its accessibility label.

| File | Content |
|---|---|
| `supabase/migrations/…_track_accepted_enrolment_requests.sql` | The table and the three functions. |
| `supabase/functions/notify-enrolment-accepted/` | `handler.ts` (logic, tested with fakes), `repository.ts`, `index.ts`. |
| `api/notifyEnrolmentAccepted.ts`, `api/unseenEnrolments.ts` | Calls to the function and to the two RPCs. |
| `hooks/useUnseenEnrolments.ts`, `hooks/useMarkEnrolmentsSeen.ts` | The count and clearing it. |
| `features/notifications/hooks/useOpenNotification.ts` | Opens *Enrolments* when the push is tapped (renamed from `useOpenNotifiedActivity`). |

Tests: `supabase/tests/enrolment_acceptance_notices.sql` (17 checks), `supabase/functions/tests/notify_enrolment_accepted.test.ts` (Deno), and the Jest tests next to each file.

## 8. Pending

- The photo of the activity in the enrolment cards depends on the activity photos (C16, Carlos): activities have no photo column yet.
- `provider_enrolled_family_profiles` (C11) returns only accepted profiles; `provider_enrolment_requests` covers every status.
