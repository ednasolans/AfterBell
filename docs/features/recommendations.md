# Recommendations (#106, #107, #108, C7)

Which activities are suggested to a customer. It is calculated in the database
at the moment of the request, from structured data only (age, interests and
town), never from free text. The function is `recommend_activities`. The app does
not call it directly: it uses the Edge Function `recommendations` (#107), which
adds the activity data, the pagination and a clear status when data is missing.
The app shows them on the home of the customer (#108).

The AI version, which reorders the first candidates and explains each one, is
the Edge Function `ai-recommendations` (#190): see [ai-recommendations.md](ai-recommendations.md).

## API: `recommend_activities(p_limit, p_offset, p_profile_id)`

No family or town is passed: the family is always the one of the logged-in
account (`SECURITY INVOKER`, so RLS applies too), and nobody can ask for another
family.

| Argument       | Meaning                                                               |
| -------------- | --------------------------------------------------------------------- |
| `p_limit`      | Page size: 1–50, default 20                                           |
| `p_offset`     | Rows to skip (`page * p_limit`)                                       |
| `p_profile_id` | Optional. The active profile: its activities go first (see **Order**) |

`p_profile_id` is only compared with the profiles of the caller's family, so the
id of another family's profile changes nothing and reveals nothing.

It returns one row per activity, so there are no duplicates:

| Column             | Meaning                                                                           |
| ------------------ | --------------------------------------------------------------------------------- |
| `activity_id`      | The activity. The caller reads the card data (title, price…) with this id         |
| `matched_profiles` | `[{ "id", "first_name" }]` of the profiles that fit it, to explain the suggestion |
| `matched_count`    | How many profiles fit it                                                          |
| `distance_meters`  | From the (blurred) point of the family to the activity. `NULL` without a point    |
| `schedule_conflict`| `true` when its schedule overlaps an active enrolment of the family (#264)        |

| Error                                 | SQLSTATE | When                                         |
| ------------------------------------- | -------- | -------------------------------------------- |
| `recommendations_not_a_customer`      | 42501    | The account has no family group (a provider) |
| `recommendations_no_city`             | 22023    | The family has not saved its town            |
| `recommendations_no_profiles`         | 22023    | The family has no profiles                   |
| `recommendations_incomplete_profiles` | 22023    | No profile has interests                     |

## Endpoint: Edge Function `recommendations` (#107)

`POST` with the session of the customer. The body is optional: `{ limit?, offset?, profile_id? }`.

| Field        | Meaning                                                     | Default |
| ------------ | ----------------------------------------------------------- | ------- |
| `limit`      | Page size, whole number from 1 to 40                        | 20      |
| `offset`     | Items to skip (`page * limit`), from 0                      | 0       |
| `profile_id` | UUID of the active profile, passed as `p_profile_id` (#108) | `null`  |

The maximum is 40 and not 50 because the function asks `recommend_activities`
for one more row than the page (`limit + 1`) to know whether there is a next
page, and that function never returns more than 50 rows.

```json
{
  "status": "OK",
  "activities": [
    {
      "activity": { "id": "…", "title": "…", "…": "a row of `activities`" },
      "matched_profiles": [{ "id": "…", "first_name": "Marc" }],
      "matched_count": 1,
      "distance_meters": 120,
      "schedule_conflict": false
    }
  ],
  "pagination": { "limit": 20, "offset": 0, "has_more": false }
}
```

`activity` has the same format as the activities of the search
(`search_activities` returns rows of `activities`), so the app reads it with
`toActivity`. The order is the one of `recommend_activities`.

### Status

The status says what the customer has to do, so an empty list is never
unexplained. They are answered with HTTP 200 and an empty `activities` list.

| `status`              | Meaning                                                         | The customer has to…                                 |
| --------------------- | --------------------------------------------------------------- | ---------------------------------------------------- |
| `OK`                  | A page of recommendations (it can be empty after the last page) | nothing                                              |
| `NO_MATCHES`          | Complete data, but nothing fits (first page)                    | wait for new activities, or change interests or town |
| `NO_CITY`             | The family has not saved its town                               | save the town                                        |
| `NO_PROFILES`         | The family has no profiles                                      | create a profile                                     |
| `INCOMPLETE_PROFILES` | No profile has interests                                        | complete a profile                                   |

`recommend_activities` stops at the first missing data (town, then profiles), so
a customer lacking both is told about the town first.

### Errors

| Code                 | HTTP | Meaning                                                  |
| -------------------- | ---- | -------------------------------------------------------- |
| `invalid_request`    | 400  | `limit` or `offset` not valid, or body not a JSON object |
| `unauthorized`       | 401  | No valid session                                         |
| `forbidden`          | 403  | The account is not a customer (a provider)               |
| `method_not_allowed` | 405  | Not POST                                                 |
| `internal_error`     | 500  | Unexpected error (the details are only in the logs)      |

### Rules

- **Only the customer's own data.** The function runs with the session of the
  caller, never the service role key, and passes no ids: `recommend_activities`
  always uses the family of `auth.uid()`. The activities are read with RLS.
- **Logs:** only `outcome` and `latency_ms`, never the user or the family data.
- **Cache (decision):** the Edge Function has **no** server cache. The query is
  cheap (it uses existing indexes), and a shared cache would store data derived
  from minors' profiles and would have to be invalidated whenever a profile, the
  town or an activity changes. A short cache lives in the app instead: TanStack
  Query keeps a page for 5 minutes (`RECOMMENDATIONS_STALE_MS`), so showing the
  screen again does not recalculate anything. The cache is per device and is
  cleared on logout. `ai-recommendations` has its own cache, per user: see
  [ai-recommendations.md](ai-recommendations.md).
  The app invalidates `recommendationKeys.all` whenever a family profile is
  created, edited or deleted and whenever the town is saved (#108), so the list
  is never older than the family data.

## Mobile app

Code in `mobile/src/features/recommendations/`.

- `api/fetchRecommendations.ts`: calls the function and maps the answer to
  `RecommendationsPage` (`status`, `recommendations`, `hasMore`). An answer the
  app does not understand is an error, never an empty list. The error codes
  `forbidden` and `unauthorized` become messages. It adds the name of each
  provider (`fetchContacts` in `lib/providerContacts.ts`), which the card shows.
- `hooks/useRecommendations.ts`: `useInfiniteQuery` with the key
  `recommendationKeys.forProfile(profileId)` (`lib/recommendationKeys.ts`,
  because the family-profiles feature invalidates `recommendationKeys.all` too).
  Each profile has its own cache, because the order depends on it. The screens
  pass the active profile and wait until it is known (`profileReady`), so the
  first page is not asked twice. It loads the next page while
  `hasMore` is true. `loadNextPage` asks for it at the end of a list.
- `components/RecommendationsSection.tsx`: "Recommended for you" on the home. A
  horizontal row in the order of the backend, with "See all". It shows a spinner
  while it loads and an error with "Try again". Without recommendations it says
  why, with an action (see **Empty states**).
- `components/RecommendationsList.tsx`: the "See all" screen
  (`app/(customer)/recommendations.tsx`), a vertical list loaded page by page,
  with pull to refresh, and the same empty states.
- `components/RecommendationsStatus.tsx` and `statusMessages.ts`: the message
  and the actions of each status other than `OK`.
- `components/RecommendationCard.tsx`: the shared `CustomerActivityCard` with
  "Suitable for" and the first names of the profiles that fit the activity.
  Tapping it opens the activity detail.

### Empty states (#109)

The status of the first page decides the message: the app never guesses from
its own data. The screens decide where each action leads.

| Status                | Message                                                 | Action                                                     |
| --------------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| `NO_CITY`             | "Set your town to see activities near you."             | "Set your town": `family-location`, back after saving      |
| `NO_PROFILES`         | "Add a family profile to get activities for their age." | "Add a profile": the profile form, back after saving       |
| `INCOMPLETE_PROFILES` | "Add interests to a profile to get suggestions."        | "Add interests": the form of the active profile, then back |
| `NO_MATCHES`          | "No activities fit your family in your town yet."       | "Search activities" and "See all activities"               |

- **Back to the recommendations:** the profile form now goes back after saving
  (`router.back()`, or the profiles list when there is nothing to go back to),
  and `family-location` goes back once the town is saved. Saving invalidates
  the recommendations, so they appear without doing anything else.
- **`NO_MATCHES` on the home:** the search and the list are on the same screen,
  so the actions use `CatalogSearch`'s handle (`ref`): `focusSearch()` puts the
  cursor in the search box, and `showAll()` clears the text and the filters but
  keeps the age of the active profile (team decision). On "See all", both go
  back to the home.
- `INCOMPLETE_PROFILES` is not in the issue, but the endpoint returns it (no
  profile has interests), and without a message the section would be empty.

### Decisions (#108)

- **Where the section is.** The home passes it to `CatalogSearch` as
  `listHeader`, so it scrolls with the activities instead of taking a fixed part
  of the screen. It is hidden while a text is searched, because the customer is
  looking for something specific; filters (such as the ages of the active
  profile) keep it.
- **Shared card.** The catalog card moved to `components/CustomerActivityCard.tsx`
  so that both features use it without importing each other. The catalog adds
  its favourite heart through the `accessory` prop (`CatalogActivityCard`). The
  helpers it needs moved to `lib/` too: `activityFormat.ts`,
  `activityVisuals.ts` and `providerContacts.ts`.
- **No favourite heart on recommendations (yet).** Favourites and their instant
  update live in the catalog feature. Customers save a recommended activity from
  its detail screen.
- **A failed next page keeps the loaded ones.** TanStack Query marks the whole
  query as an error, so the components only show the full error when no page
  has loaded; otherwise the footer offers "Try again".

## Rules of the calculation

An activity is recommended when **all** of this is true:

- It is `published`, and its provider has an approved profile (like the catalog
  and the search, so a card can always be opened).
- It has not finished: `end_date IS NULL OR end_date >= current_date`. An
  activity that starts in the future is recommended.
- It takes place in the town of the family: `lower(addresses.city) = lower(family_groups.city)`.
  Families do not store a postal code, so only the town is compared.
- It fits **at least one profile**:
  - **Age:** the age is calculated now from `date_of_birth`
    (`age(current_date, date_of_birth)`), never stored. `age_bracket(years)`
    gives the range (`0-3` … `adult`), and the activity fits when its
    `target_age_ranges` contain it or `all_publics`.
  - **Interests:** the category of the activity is one of the interests of the profile.

A profile **without interests** fits nothing, and the function says so with
`recommendations_incomplete_profiles` when that leaves no usable profile. Every
profile has a date of birth since #151 (the old `age_range` was removed).

### Schedules of the family (#264)

An activity whose weekly schedule overlaps an **active enrolment** of the family
is not dropped: it goes **last** and is marked with `schedule_conflict`. It is
decided with rules, in the database (no AI, no extra cost).

- **Active enrolment:** `pending` or `accepted`, of any profile of the family,
  in an activity that has not finished. Rejected, cancelled and finished ones
  take no time. It counts the profile's own enrolments too, not only those of
  the other members: nobody can be in two places at once, and the adult cannot
  take two children to different places at the same time.
- **Overlap:** one slot of each activity on the same day with overlapping times
  (`17:00-18:00` and `18:00-19:00` do not overlap), **and** overlapping dates
  (an empty date is open-ended, so a `whole_year` activity overlaps any dates).
- **Not a conflict:** the activity the family is already enrolled in, and
  activities without weekly slots (some events and temporary activities), which
  cannot be compared by hour.
- **Why ranked last and not dropped (decision):** a conflict can be solved (the
  family can cancel, or choose which child goes), and a dropped activity could
  not even be found again. The mark lets the apps tell it apart.
- **Only the enrolments the account sent can be read** (RLS: `customer_id =
  auth.uid()`), like "My requests". A second adult of the family does not see
  the other adult's requests here.
- **AI on top:** `ai-recommendations` reorders the activities with the LLM, but
  keeps the ones with `schedule_conflict` after the others, in the order the AI
  gave them. See [ai-recommendations.md](ai-recommendations.md).

## Order

1. Activities without a schedule conflict first (#264).
2. More profiles that fit it (`matched_count`).
3. Then the ones that fit the active profile (`p_profile_id`, #108). With Laia
   active, an activity for Laia and Marc still goes first; among the ones for
   one profile, Laia's go before Marc's.
4. Closest first. Activities without a point go last.
5. Newest first, then `id`, so pages never repeat or skip rows.

The order is decided in the database, not in the app: the list is paginated, so
reordering each page would mix pages.

## Indexes

No new index. The filters use the ones that exist: `activities_target_age_ranges_idx`
(GIN, for `&&`), `addresses_city_lower_idx` (for `lower(city)`),
`activities_category_idx` and `family_profiles_family_group_id_idx`.

## Files

| File                                                                                  | What it does                                                                            |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `supabase/migrations/20261120120000_recommend_activities_for_family.sql`              | `age_bracket()` and the new `recommend_activities()` (the first version had no callers) |
| `supabase/migrations/20261120192014_prioritise_active_profile_in_recommendations.sql` | `p_profile_id`: the active profile first among activities that fit as many profiles     |
| `supabase/migrations/20261216130000_recommendations_respect_schedules.sql`            | `schedule_conflict`: activities that overlap an enrolment of the family go last (#264)  |
| `supabase/tests/recommendations.sql`                                                  | SQL tests (rolled back)                                                                 |
| `supabase/functions/_shared/recommendationCandidates.ts` | Calls `recommend_activities`, reads the activities and joins them; shared with `ai-recommendations` |
| `supabase/functions/recommendations/`                                                 | The Edge Function (`handler.ts` logic, `repository.ts` Supabase calls, `index.ts`)      |
| `supabase/functions/tests/recommendations.test.ts`                                    | Deno tests of the handler, with fake dependencies                                       |
| `supabase/tests/recommendations_endpoint.sh`                                          | Integration test with real sessions (login, JWT, RLS and the SQL function)              |
| `mobile/src/features/recommendations/`                                                | API, hook, section, "See all" list and their tests                                      |
| `mobile/src/app/(customer)/recommendations.tsx`                                       | The "See all" screen                                                                    |
| `mobile/src/components/CustomerActivityCard.tsx`                                      | The activity card customers see, shared with the catalog                                |

## How to test

1. `npx supabase db reset`
2. `docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/recommendations.sql`
   Every line must start with `ok`. It covers the age ranges and the birthday
   change, interests, town (without case), finished and draft activities,
   providers without an approved profile, order, duplicates, pagination, the
   missing-data errors and that another family or a provider cannot use it.

   The last section (#264) checks the overlaps: same day and times, touching
   ends, dates that do and do not overlap, cancelled, rejected and finished
   enrolments, the enrolled activity itself, and that conflicts go last.
   The checks assume only the test data exists: if your local database has
   other activities in the same town, some older checks fail even without
   the changes, so run it after `db reset`.

3. `npx supabase start`, and in another terminal `npx supabase functions serve`,
   then `bash supabase/tests/recommendations_endpoint.sh`. Every line must start
   with `ok`. It creates its own users and data and deletes them at the end. It
   covers 401 and 403, that each family only sees its own matches, pagination,
   the limit, the three missing-data statuses and `NO_MATCHES`.
4. `deno test --allow-env` in `supabase/functions` and
   `npx jest src/features/recommendations` in `mobile`.
5. In the app, log in as a customer with a town and a profile with date of
   birth and interests. The home shows "Recommended for you" above "Discover
   activities", each card with "Suitable for <name>". Tap a card (detail), tap
   "See all" (full list, scroll to the end to load more). Edit the profile's
   interests or the town and go back: the row changes.
6. Empty states (#109): log in as a customer without a town. The home says
   "Set your town"; set it and the app comes back to the home. Then the same
   with no profiles ("Add a profile") and with a profile without interests
   ("Add interests"). In a town with no matching activities, "Search
   activities" puts the cursor in the search box, and "See all activities"
   clears the filters but keeps the age.

## Pending

- The favourite heart on the recommendation cards.
