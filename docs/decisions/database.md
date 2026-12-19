# Decision 002: Database design

## Status

Accepted. Every table in this document is implemented: `accounts`, `technical_sheets`, `addresses`, `activities`, `categories`, `languages`, `favourites`, `enrolment_requests`, `family_groups`, `family_group_members`, `family_profiles`, `provider_profiles`, `search_summary_cache`, `search_summary_requests`, `ai_recommendation_cache`, `ai_recommendation_requests`, `conversations`, `messages`, `activity_reviews`, `activity_review_photos`, `marketplace_items`, `push_tokens`, `search_interests`, `notification_log`, `payments` and `family_invitations`.
New tables (events, enrollments, favourites…) are added to this document, its diagrams and `database.dbml` in the same pull request as their migration.

## Context

AfterBell stores data of three kinds of people with very different privacy needs:

- **Providers** (clubs, schools, academies, tutors) publish activities that every family must be able to find.
- **Families** describe their children (minors) to receive recommendations. Nobody outside the family may see that data.
- **The AI** reads each provider's technical sheet and writes a public profile.

The app talks to Supabase directly with the **publishable key**, which anyone can extract from the app. Therefore the database, not the app, has to enforce who can read and change each row. The app validation only improves the user experience.

The database is changed by four people in parallel, in different branches, during short sprints. The design has to be easy to understand, easy to extend with new migrations and hard to break by mistake.

## Schema

### Current tables

```mermaid
erDiagram
    AUTH_USERS ||--|| ACCOUNTS : "creates (trigger)"
    ACCOUNTS ||--o{ TECHNICAL_SHEETS : "provider_id"
    ACCOUNTS ||--o{ ADDRESSES : "provider_id"
    ACCOUNTS ||--o{ ACTIVITIES : "provider_id"
    ADDRESSES ||--o{ TECHNICAL_SHEETS : "main address (address_id, provider_id)"
    ADDRESSES ||--o{ ACTIVITIES : "takes place at (address_id, provider_id)"
    CATEGORIES ||--o{ ACTIVITIES : "category (name)"
    ACTIVITIES ||--o{ LANGUAGES : "activity_id"
    ACTIVITIES ||--o{ FAVOURITES : "activity_id"
    FAMILY_PROFILES ||--o{ FAVOURITES : "family_profile_id"
    ACTIVITIES ||--o{ ENROLMENT_REQUESTS : "activity_id"
    ACCOUNTS ||--o{ ENROLMENT_REQUESTS : "customer_id"
    ENROLMENT_REQUESTS ||--o{ PAYMENTS : "enrolment_request_id"
    ACCOUNTS ||--o{ MARKETPLACE_ITEMS : "seller_id"
    CATEGORIES ||--o{ MARKETPLACE_ITEMS : "category (name)"
    ACCOUNTS ||--o{ PUSH_TOKENS : "account_id"
    ACCOUNTS ||--o{ SEARCH_INTERESTS : "account_id"
    CATEGORIES ||--o{ SEARCH_INTERESTS : "category (name)"
    ACCOUNTS ||--o{ NOTIFICATION_LOG : "account_id"
    ACTIVITIES ||--o{ NOTIFICATION_LOG : "activity_id"

    ACCOUNTS {
        uuid id PK "same id as auth.users"
        text email
        text account_type "customer | company"
        timestamptz created_at
    }
    TECHNICAL_SHEETS {
        uuid id PK
        uuid provider_id FK "DEFAULT auth.uid()"
        text name
        text provider_type
        text description "optional, max 500"
        uuid address_id FK "main address"
        text phone_number "phone or email required"
        text email
        text website "optional, http(s)://"
        text_array activity_types "at least one"
        text_array facilities
        timestamptz created_at
        timestamptz updated_at "set by a trigger"
    }
    ADDRESSES {
        uuid id PK
        uuid provider_id FK "DEFAULT auth.uid()"
        text address "older rows only, NULL in new rows"
        text street "max 200"
        text number "max 20"
        text floor "optional, max 20"
        text door "optional, max 20"
        text postal_code "max 20"
        text city "max 100"
        text province "max 100"
        text country "max 100"
        geography location "Point 4326, optional"
        timestamptz created_at
    }
    ACTIVITIES {
        uuid id PK
        uuid provider_id FK "DEFAULT auth.uid()"
        uuid address_id FK "where it takes place"
        text title
        text description "optional, max 1000"
        text category
        text type "whole_year | event | temporary"
        text event_type "sport | cultural | leisure | gastronomy, optional for legacy events"
        date start_date "required if temporary, never if whole_year"
        date end_date "required if temporary, never if whole_year"
        text status "draft | published"
        bool is_tutor
        text_array target_age_ranges
        jsonb schedule "list of slots, optional unless whole_year"
        numeric price "0 (free) or >= 0.50"
        text price_period
        int max_participants "1 to 1000, empty only with no limit"
        bool unlimited_participants "true only on purpose"
        text photo_path "optional, in the bucket activity-photos"
        text search_normalized "set by a trigger"
        timestamptz created_at
        timestamptz updated_at "set by a trigger"
    }
    CATEGORIES {
        uuid id PK
        text name "unique, immutable"
        text category_type "individual | collective"
        text label_ca
        text label_es
        text label_en
    }
    LANGUAGES {
        uuid id PK
        uuid activity_id FK
        text language
        text level
    }
    FAVOURITES {
        uuid family_profile_id PK
        uuid activity_id PK
        timestamptz created_at
    }
    ENROLMENT_REQUESTS {
        uuid id PK
        uuid activity_id FK
        uuid customer_id FK
        uuid family_profile_id FK
        text message "optional, max 1000"
        text status "pending | accepted | rejected | cancelled"
        timestamptz created_at
        timestamptz updated_at "set by a trigger"
    }
    PAYMENTS {
        uuid id PK
        uuid enrolment_request_id FK
        integer amount_cents ">= 50, from the activity price"
        text currency "eur"
        text price_period "the period that is paid"
        text stripe_payment_intent_id UK
        text status "pending | succeeded"
        timestamptz paid_at "set by the webhook"
        timestamptz created_at
        timestamptz updated_at "set by a trigger"
    }
    MARKETPLACE_ITEMS {
        uuid id PK
        uuid seller_id FK "DEFAULT auth.uid(), customer accounts only"
        text title "max 80"
        text description "optional, max 1000"
        numeric price ">= 0, 0 is a gift"
        text category "FK categories (name)"
        text type "clothing | footwear | instrument | books | accessories | equipment"
        text clothing_size "required for clothing only"
        smallint shoe_size "EU 16-48, required for footwear only"
        text_array photos "1 to 5 paths in the bucket marketplace-photos"
        text status "published | sold"
        timestamptz created_at
    }
    PUSH_TOKENS {
        uuid id PK
        uuid account_id FK "DEFAULT auth.uid(), customer accounts only"
        text token "UNIQUE, Expo push token"
        text platform "ios | android"
        timestamptz created_at
        timestamptz last_seen_at
    }
    SEARCH_INTERESTS {
        uuid account_id PK "FK accounts, DEFAULT auth.uid()"
        text category PK "FK categories (name)"
        timestamptz created_at
        timestamptz last_searched_at
    }
    NOTIFICATION_LOG {
        uuid id PK
        uuid account_id FK
        uuid activity_id FK
        text title "max 100"
        text body "max 300"
        text source "ai | template"
        date sent_on "UNIQUE with account_id: 1 per day"
        timestamptz sent_at
    }
```

### Families and AI profiles

```mermaid
erDiagram
    ACCOUNTS ||--o| FAMILY_GROUP_MEMBERS : "account_id (one group per account)"
    FAMILY_GROUPS ||--|{ FAMILY_GROUP_MEMBERS : "family_group_id"
    FAMILY_GROUPS ||--o{ FAMILY_PROFILES : "family_group_id"
    FAMILY_GROUPS ||--o{ FAMILY_INVITATIONS : "family_group_id"
    ACCOUNTS ||--o| PROVIDER_PROFILES : "provider_id (one per provider)"

    FAMILY_GROUPS {
        uuid id PK
        text city "optional, max 100"
        geography location "Point 4326, blurred to about 1-2 km"
        timestamptz created_at
    }
    FAMILY_GROUP_MEMBERS {
        uuid account_id PK "FK accounts, customer accounts only"
        uuid family_group_id FK
        timestamptz created_at
    }
    FAMILY_PROFILES {
        uuid id PK
        uuid family_group_id FK
        text first_name "max 50"
        date date_of_birth "required, not in the future"
        text_array interests "activity categories"
        enum role "defaults to other"
        enum avatar_hairstyle "optional, defaults by role"
        enum avatar_hair_color
        enum avatar_background
        enum avatar_skin_tone
        enum avatar_shirt_color
        text avatar_photo "optional private image data URL"
        timestamptz created_at
    }
    FAMILY_INVITATIONS {
        text token PK "32 random hex characters"
        uuid family_group_id FK
        uuid created_by FK "accounts"
        timestamptz created_at
        timestamptz expires_at "7 days after created_at"
        uuid used_by FK "accounts, set when used"
        timestamptz used_at "set when used"
    }
    PROVIDER_PROFILES {
        uuid id PK
        uuid provider_id FK "UNIQUE, one profile per provider"
        text headline "max 120"
        text description "max 2000"
        text status "draft | pending_approval | approved"
        text approved_headline "set by a trigger"
        text approved_description "set by a trigger"
        text model "LLM that generated it"
        timestamptz generated_at
        timestamptz approved_at "set by a trigger"
        timestamptz sheet_updated_at "set by a trigger"
    }
```

### Reviews (C10)

```mermaid
erDiagram
    ACTIVITIES ||--o{ ACTIVITY_REVIEWS : "activity_id"
    ACCOUNTS ||--o{ ACTIVITY_REVIEWS : "author_id"
    FAMILY_GROUPS ||--o{ ACTIVITY_REVIEWS : "family_group_id (one review per family)"
    ACTIVITY_REVIEWS ||--o{ ACTIVITY_REVIEW_PHOTOS : "review_id (up to 3)"

    ACTIVITY_REVIEWS {
        uuid id PK
        uuid activity_id FK
        uuid author_id FK "DEFAULT auth.uid()"
        uuid family_group_id FK "set by a trigger"
        smallint rating "1-5"
        text body "optional, max 1000"
        timestamptz created_at
        timestamptz updated_at "set by a trigger"
    }
    ACTIVITY_REVIEW_PHOTOS {
        uuid id PK
        uuid review_id FK
        text storage_path "review-photos bucket, <review_id>/..."
        smallint position "1-3"
        timestamptz created_at
    }
```

### Chat (C13)

```mermaid
erDiagram
    ENROLMENT_REQUESTS ||--o| CONVERSATIONS : "enrolment_request_id (one chat per request)"
    ACCOUNTS ||--o{ CONVERSATIONS : "customer_id (requester or buyer)"
    ACCOUNTS ||--o{ CONVERSATIONS : "owner_id (provider or seller)"
    CONVERSATIONS ||--o{ MESSAGES : "conversation_id"
    ACCOUNTS ||--o{ MESSAGES : "sender_id"
    MARKETPLACE_ITEMS ||--o{ CONVERSATIONS : "marketplace_item_id (one chat per buyer)"

    CONVERSATIONS {
        uuid id PK
        text context "enrolment | marketplace"
        uuid enrolment_request_id FK "unique, only for enrolment"
        uuid marketplace_item_id FK "unique per buyer, only for marketplace"
        uuid customer_id FK
        uuid owner_id FK
        timestamptz created_at
        timestamptz last_message_at "set by a trigger"
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        uuid sender_id FK "DEFAULT auth.uid()"
        text body "1-2000, no spaces around"
        timestamptz created_at
    }
```

The whole schema, with every table, is also in [`database.dbml`](database.dbml): paste it in [dbdiagram.io](https://dbdiagram.io) to see and move the diagram, and export it as an image or PDF. Keep it in sync with these diagrams.

The source of truth is always the migrations in `supabase/migrations/`. To see the real schema of your local database, open Studio (`http://127.0.0.1:54323`) → *Database → Schema Visualizer*. Update the diagrams above in the same pull request as any migration that changes a table.

## Decisions

### General rules

| Decision | Alternatives considered | Why |
|---|---|---|
| **UUID primary keys** (`gen_random_uuid()`) | Integer ids (as drawn in the first diagram, because the drawing tool had no UUID type) | Supabase user ids are UUIDs and every RLS policy compares rows with `auth.uid()`. UUIDs can also be created without asking the database for the next number and do not reveal how many rows exist. |
| **`accounts` table with the same id as `auth.users`**, created by a trigger | Reading `auth.users` directly / creating the account from the app | The `auth` schema belongs to Supabase and is not exposed to the app. The trigger guarantees that every user has exactly one account, even if the app fails after sign-up. |
| **`account_type` (`customer` or `company`)** and the function `is_company()` | One table per account type | Most rules only need to know "is this user a provider?". `is_company()` is reused by every policy that is limited to providers. |
| **Owner columns default to the logged-in user** (`provider_id DEFAULT auth.uid()`) | The app sends the owner id | The app cannot send a wrong or forged owner; RLS checks it anyway. It is one field less in every insert. |
| **Two security layers in every table:** column privileges (`GRANT`) and Row-Level Security | RLS only | RLS decides **which rows** a user can touch, but not **which columns**. Without column privileges an owner could change `provider_id` (give the row to someone else), `id`, `type` or `created_at`. Each table starts with `REVOKE ALL` and grants only what the app needs. |
| **Start closed** (no policy = no access) | Open first and close later | Opening access later is a new policy. Closing it after a release means the data has already been exposed. |
| **`CHECK` constraints mirror the app validation**, including length limits | Validation only in the app | The publishable key lets anyone skip the app. The limits also cap the text that is sent to the LLM (cost and prompt injection). |
| **Value lists as `TEXT` + `CHECK`** (provider types, ages, facilities, price periods) | PostgreSQL `ENUM` types / lookup tables | Adding a value is a simple migration that replaces the constraint (as done for `outdoor_field` and `indoor_court`); an `ENUM` cannot easily remove or rename values. The values in the `CHECK` are exactly the values of the app lists. Categories are the exception: since C11 they live in the `categories` table. |
| **Optional text is `NULL`**, never `''` | Empty strings | One way of saying "no value" keeps queries and `CHECK` constraints simple (`email IS NOT NULL`). |
| **Money is `NUMERIC(8, 2)`** with a price period | `FLOAT` / integer cents without a period | `FLOAT` cannot store 0.10 exactly. A price without a period ("40" per month or per year?) is ambiguous. |
| **`updated_at` only where a feature needs it** (`activities`, `technical_sheets`, `enrolment_requests`) | Adding it to every table | Keeping it right needs a trigger per table. The technical sheet needs it to detect an out-of-date profile. |
| **Permanent deletes** where deleting is allowed | Soft delete (`deleted_at`) | Simpler for the course project. Every query would otherwise have to filter deleted rows. |
| **An index on every foreign key used by policies or joins**, no other indexes | Indexing "just in case" | Policies filter by `provider_id` on every query. Other indexes are added when a real query needs them. |

### Providers: technical sheet, addresses and activities

| Decision | Alternatives considered | Why |
|---|---|---|
| **Technical sheets are private to their owner**; customers get the contact details from `public_provider_contacts()` | Readable by families | Families see the public profile generated by the AI, not the raw sheet. The function returns only the name and contact details of providers with a published activity. |
| **Ages, schedule and prices belong to each activity**, not to the sheet | Keeping them in both tables | A provider offers activities with different ages, times and prices. Keeping them in two places would duplicate data. |
| **`addresses` is its own table**, with structured fields (street, number, floor, door, postal code, city, province, country) | Address and city as columns of the sheet / street and number in one text (Sprint 1) | A provider can teach in several places (a main venue and a sports centre), and each activity takes place in one of them. C11 structured the fields; `address` remains only for older rows, and the app shows it when it exists. |
| **Addresses are entered in the technical sheet form**, and the first one is the sheet's main address (`technical_sheets.address_id`) | Asking for them at sign-up / a separate addresses screen | The sheet is where the provider describes itself; the sign-up stays short. Using the first address as the main one avoids an extra "main" field. |
| **Composite foreign keys** `(address_id, provider_id) → addresses (id, provider_id)` | A simple foreign key `address_id → addresses (id)` plus a check in the app | With a simple key, a provider could attach its activity to another provider's address (addresses are readable by every logged-in user). The composite key makes the database reject it. It needs `UNIQUE (id, provider_id)` in `addresses`. |
| **An address in use cannot be deleted** (`ON DELETE NO ACTION`) | `ON DELETE CASCADE` / `SET NULL` | Deleting an address must never delete activities or leave them without a place. `NO ACTION` is checked at the end of the statement, so deleting an account still removes its sheets, activities and addresses together. |
| **Addresses are readable by every logged-in user** | Owner only | Families need to know where an activity takes place. Only the owner can create, change or delete them. |
| **The sheet and its addresses are saved in several requests**, and the new addresses are deleted if a later step fails | One database function (`rpc`) that saves everything in a transaction | Simpler to write and test for now. If more multi-table saves appear, move them to a `SECURITY INVOKER` function so that they are atomic. |
| **Logged-in users read published activities; the owner also reads its drafts** and only the owner can change or delete them | Owner only / every activity public | Families must find activities, but not work in progress. Users without a session (`anon`) cannot read them. Publishing needs a complete technical sheet and a structured address, checked by `require_publication_fields`. |
| **Schedule as a `JSONB` list**, validated by `is_valid_schedule()` | A `time_slots` table | One insert saves the whole activity and the shape matches the app type `TimeSlot`. The function checks each slot (day, `HH:MM`, start before end), because a `CHECK` cannot loop over a list. |
| **One price with its period** (`price`, `price_period`) | A price range (`price_min`, `price_max`), used in Sprint 1 | Providers publish one price per activity; the range made the form and the catalog harder to read. Existing activities kept the lower price of their range. |
| **`type` can be changed by the owner** (`whole_year`, `temporary`; `event` is pending the decision of #91) | Fixed after creation (Sprint 1) | C1 asks providers to switch an activity between whole-year and temporary. The update sends the type and the dates together. |
| **`start_date` and `end_date` are `DATE` columns, required for `temporary` and rejected for `whole_year`** | Storing dates in the schedule / ignoring dates on whole-year activities | They can be sorted and filtered. Rejecting makes a client mistake visible instead of hiding it; the app sends `NULL` when the type becomes whole-year. |
| **The date rules live in the `validate_activity_dates` trigger** | Only `CHECK` constraints | A `CHECK` cannot use `current_date`, and its error only names the constraint. The trigger returns one clear message per case. |
| **A past start date is rejected only when the start date is being set** (on insert, or when `start_date` or `type` changes) | Always | A provider must be able to edit an activity that has already started, for example to extend its end date. |
| **An already published activity is checked for publication again only if a checked field really changes** | Checking on every update | The app sends every field on each save, so activities with an older address could not be edited at all. |
| **The number of enrolled people is not stored** | An `enrolled_count` column | A stored counter can drift from reality. `activity_capacity()` counts the accepted requests in `enrolment_requests`. |
| **One optional photo per activity, as a path** (`photo_path`, checked by `is_valid_activity_photo()`), in the **public bucket `activity-photos`, folder per provider** (#258) | A list of photos like the marketplace / always the image of the category | The detail and the cards show one image. Without a photo the app shows the image of the category, so older activities still work. Same bucket rules as the marketplace: only companies upload, each one only in its own folder; the app deletes the old file when the photo changes or the activity is deleted. `activities_in_bbox` and `my_favourites` were created again to return the photo. |
| **Activities point to the provider (`provider_id`), not to its profile** | `provider_profile_id` in activities | The profile is generated text that can be regenerated or replaced; the provider is the stable owner of the activity. |

### Sprint 2 tables (C11)

| Decision | Why |
|---|---|
| **`categories` is a table**, referenced by `activities.category` | Each category has a type (`individual` or `collective`). Names cannot be changed or deleted, because `technical_sheets` and `family_profiles` store them in arrays, checked by a trigger. |
| **`languages` belongs to an activity** | Publication requires at least one `public.languages` row with a language and level for activities in the `language` category. `activities.is_tutor` identifies private tutoring independently of this rule. |
| **An activity can have no limit of participants, but only on purpose** (`unlimited_participants`) | A `NULL` maximum meaning "no limit" / no limit at all | Team decision: an empty maximum must not mean "no limit" just because someone forgot it. The flag is `false` by default, so a missing maximum is rejected. |
| **One family profile per request; a full activity does not accept requests** | Several profiles per request / pending requests on a full activity | Each child is accepted or rejected on its own, and a request that can never be accepted would only confuse the family. See [`enrolments.md`](../features/enrolments.md). |
| **The maximum cannot go below the accepted participants** (trigger `activities_participant_limit_above_accepted`) | Letting the activity be "overbooked" | Team decision (#119): the provider gets a clear message instead of an activity with more people than places. It locks the same row as `accept_enrolment_request`, so the two cannot cross. |
| **`enrolment_requests` can only be changed through functions** (`send_`, `accept_`, `reject_` and `cancel_enrolment_request`) | The functions check who is calling and lock the activity row, so two acceptances cannot go over `max_participants`. |
| **Favourites are read through `my_favourites(p_family_profile_id)`** | Customers cannot read unpublished activities, so a plain query would hide them. The function keeps them in the list marked as not available. See [`favourites.md`](../features/favourites.md). |
| **Favourites belong to a family profile** (`favourites.family_profile_id`), not to the account (changed in #104) | Each child has their own list: with favourites of the account (#116), saving for one child saved for every child. The members of the family share them, like the profiles. The favourites saved until then were deleted: they did not say for whom they were saved. |
| **`search_summary_cache` and `search_summary_requests` have no client access** | Only the backend uses them, and they store no search text linked to a person. |

### Marketplace (C5)

| Decision | Alternatives considered | Why |
|---|---|---|
| **Only customer accounts sell** (`NOT is_company()` in the insert policy and in the Storage policy) | Any account | #181: families sell second-hand material. Providers publish activities, not items. Any logged-in user reads published items. |
| **`category` is a foreign key to `categories`**, like activities | A separate list of sports | The search chips use the same sports as activities (#184). A new category added to the catalogue works in both places. |
| **`published` and `sold`, no `draft`** | `draft \| published \| sold` | The AI only pre-fills the form in the app (#181); the user reviews it before saving, so there is nothing to keep half done in the database. The seller can switch between the two states. |
| **Sold items are readable only by their seller** | Readable by everyone, filtered by the app | A sold item must disappear from the search (#186) without relying on the app to filter it. |
| **The seller can delete its items** | No delete (mark as sold only) | Team decision. The conversations about a deleted item are deleted with it (`ON DELETE CASCADE`, #223). |
| **Sizes depend on the type, enforced by one constraint** (`marketplace_item_size_matches_type`) | Two free optional columns | A shirt without a size or a book with a shoe size would break the filters. Clothing sizes are a `TEXT` list (children by age, adults by letter) and shoe sizes an EU number from 16 to 48. |
| **Price is `NUMERIC(8, 2)` and can be 0** | A price greater than 0 | Giving material away is a real use. `0` is a valid price here, not a missing value. |
| **Photos are paths in a `text[]` column**, checked by `is_valid_marketplace_photos()` (1 to 5, inside the seller's folder) | A `marketplace_item_photos` table | The list is always read and written with the item. The function stops an item from pointing to another seller's photos; a `CHECK` cannot loop over an array, so it is a function. |
| **Public bucket `marketplace-photos`, folder per seller** (`<seller_id>/<name>`) | A private bucket with signed URLs | Photos are shown in every list; signed URLs would add code to every screen. Nobody can list the bucket and the file names are random, so a photo is only reachable by its URL. Only the owner uploads and deletes in its folder; there is no update policy, so a photo is replaced by uploading a new file. |
| **Deleting an item does not delete its files** | A trigger on `storage.objects` | Supabase blocks direct deletes in its tables ("Use the Storage API instead"). The app removes the photos with the Storage API. |
| **No `updated_at`** | Adding it | No feature needs it yet. |

### Notifications (C1)

| Decision | Alternatives considered | Why |
|---|---|---|
| **Notifications belong to the account**, not to a family profile | Interests per child | A push reaches a phone, which belongs to a parent. Storing what each child is interested in would add data about minors that the feature does not need. |
| **Only customer accounts** register tokens and interests (`NOT is_company()` in the functions) | Any account | C1 notifies families about new activities. Notifying providers (e.g. chat, #222) needs its own decision and migration. |
| **Tokens and interests are written only through functions** (`register_push_token`, `save_search_interest`); the app reads and deletes its own rows | Direct `INSERT`/`UPDATE` with RLS | A token belongs to a phone: when another user signs in on it, the row has to move to the new account, which an owner-only `UPDATE` policy cannot do. The functions also set the dates with the server clock and keep the lists short (5 tokens, 20 interests), which bounds the work of the Edge Function and the size of the LLM prompt. |
| **`search_interests` stores only the category** | The search text, the city or the profile searched for | It is all C1.4 and C6.1 need. The city comes from `family_groups` and the age band from the family profiles when the backend needs them; the LLM only receives category, city and age band. |
| **Opt-in = having a push token** | A `notifications_enabled` column | The consent screen (C1.6) registers the token only after the user accepts; turning notifications off deletes the tokens. One fact lives in one place. |
| **The limit of 1 notification per day is a `UNIQUE (account_id, sent_on)` constraint** | Counting rows in the Edge Function | notify-new-activity inserts the log row before sending; when two activities are published at the same time, only one insert wins, without locks. `sent_on` is the day in `Europe/Madrid`, so the limit resets at local midnight. |
| **`notification_log` has no client access** | Readable by its owner | Like `search_summary_requests`: no screen needs it. Start closed. |

### Payments (C4)

| Decision | Alternatives considered | Why |
|---|---|---|
| **A payment is one period of the activity price** (for example, the first month), stored in cents with its period | The whole course / recurring payments (Stripe Subscriptions) | Team decision (#175): it is enough for the demo, and the table keeps what was charged even if the price changes later. Subscriptions are future work. |
| **Only the Edge Functions write payments** (service role); families and providers only read them | Inserting from the app | The amount comes from the database and the enrolment is paid only when the webhook has verified the Stripe signature, never because the app says so. |
| **The payment status is not a column of `enrolment_requests`**: an enrolment is paid when it has a `succeeded` payment (`enrolment_paid_at`) | A `payment_status` column on the enrolment | One fact lives in one place: the two can never disagree. The lists return `paid_at`. |
| **Two statuses: `pending` and `succeeded`** | Also `failed` | A declined card leaves the PaymentIntent open and Stripe lets the family try again with it; the PaymentSheet shows the error. |
| **At most one pending and one succeeded payment per enrolment** (partial unique indexes) | Checking it only in the Edge Function | Paying twice is impossible even with two taps at the same time, and the open PaymentIntent is reused. |
| **A paid enrolment cannot be cancelled from the app** (`cancel_enrolment_request`) | Cancelling without refund / with an automatic refund | Team decision (#175): the family talks to the provider. Refunds are future work. |
| **The payments go with their enrolment** (`ON DELETE CASCADE`) | Keeping them / blocking the deletion | Stripe keeps the record of every charge; the app only needs the payments of enrolments that exist. |
| **Free activities are not paid** | A payment of 0 | Stripe does not accept less than 0.50 €, so `amount_cents >= 50`. |
| **An activity costs 0 (free) or at least 0.50 €** (`activity_price_is_valid`, #177) | Allowing any price and paying small ones outside the app | Team decision: every price can be charged in the app, so there is no case of "it cannot be paid". The form checks the same rule. |
| **The rules to pay are in `prepare_enrolment_payment`**, called with the family's session | Checking them in the Edge Function with the service role | The function checks `auth.uid()` like the enrolment functions do, and the rules are tested in SQL. The Edge Function only talks to Stripe and writes the payment. |
| **The webhook marks a payment with `mark_payment_succeeded`**, only for the service role, and it is idempotent (#178) | Updating the row directly from the Edge Function | Stripe can send an event more than once: the function locks the payment, does nothing if it is already paid, and reports unknown and duplicate payments instead of failing, so Stripe does not retry them forever. |
| **The paid amount is the one Stripe charged** (`amount_received`) | Rejecting a payment whose amount differs | The provider can change the price while the family pays; the table must match what was really charged. |

### Families

| Decision | Alternatives considered | Why |
|---|---|---|
| **`family_groups` + `family_group_members`** | Children linked directly to one account | Two parents (two accounts) must share the same children and see the same recommendations. |
| **One account belongs to one family group** (`account_id` is the primary key of `family_group_members`) | Several groups per account | Team decision: it keeps "my family" unambiguous in every screen and policy. |
| **Only `customer` accounts can be members** | Any account | Providers do not have families in the app. Checked in the trigger and in the policies (`NOT is_company()`). |
| **A group is created automatically for every new customer account** (a new trigger on `accounts`) | The app creates it after sign-up | Every family screen can assume the group exists. Another adult joins an existing group with an invitation link (#251). |
| **`family_profiles` store a first name, a date of birth and interests** | Full name / age as a number / age range | The children are minors: store the minimum. The date of birth was agreed with the client in C11, so the age is calculated and never goes out of date. #151 removed `age_range` and deleted the profiles without a date. Interests use the activity categories. |
| **Family profile roles and avatars are private** | Public photo bucket | #261 adds a role, illustrated avatar settings and an optional photo. The photo shares the profile row and its family membership policy. The 1 MiB cap limits the size of the encoded photo. |
| **Family data is visible only to the members of the group** | Visible to providers | Nobody else needs it. When a family signs up for an activity, the enrollment will store what the provider needs. |
| **Membership checks use a `SECURITY DEFINER` helper** (`is_family_member(group_id)`) | A subquery on `family_group_members` inside its own policy | A policy on `family_group_members` that reads `family_group_members` calls itself and fails with *infinite recursion*. The helper reads the table without RLS and returns only `true` or `false`. |
| **The family location is a town and a point blurred to about 1-2 km, stored in `family_groups` and written only through `set_family_location`** (#139) | The exact position / a location per profile | Recommendations by distance need it, but a family's home must never be stored. See [`location.md`](../features/location.md). |
| **Protect the first family profile from deletion** | Adding an `is_main` column or allowing every profile to be deleted | The first profile in a family group is considered the main profile, determined by `created_at ASC, id ASC`. The database does not store an `is_main` column. A `BEFORE DELETE` trigger prevents deleting this profile, ensuring that a family with at least one profile cannot become empty through profile deletion. |
| **Another adult joins with an invitation link** (`family_invitations`, #251): the token expires in 7 days and is used once, and only `create_family_invitation` and `accept_family_invitation` use the table | A code typed by hand / a link that never expires | The link gives access to the data of minors, so a forwarded or old link must not work. Joining moves the account and its family profiles (with their favourites, requests and reviews) to the new group and deletes the old one. An adult who already shares a family cannot join another one: its profiles belong to the other adults too. |

### Reviews (C10)

| Decision | Alternatives considered | Why |
|---|---|---|
| **One review per family and activity** (`UNIQUE (activity_id, family_group_id)`), with the family set by a trigger | One per account | Team decision (#206): two parents of the same family would otherwise review the same activity twice. |
| **Only families with a request accepted now can review** (`has_accepted_enrolment`) | Any family that was ever accepted | Team decision: the requests do not keep whether a cancelled request had been accepted. |
| **Only the author edits or deletes the review**; the provider cannot | The whole family / the provider moderates | Team decision. The provider must not be able to hide bad reviews. |
| **Reviews are shown without the author's name or private identifiers** | The first name of the main family profile / a name on the account | The main profile is usually a child. #198 restricts direct SELECT privileges on `author_id` and `family_group_id`. The read RPCs return ownership flags for the caller and retain the existing RLS visibility rules. |
| **The checks are in a trigger with clear messages, and in RLS** | Only RLS | RLS only says "violates row-level security policy"; the trigger tells the family why it cannot review. RLS still protects the table if the trigger changes. |
| **Photos in a public bucket (`review-photos`)**, in the folder of their review, with a table that keeps their order | A private bucket with signed URLs / an array column | Team decision: the app shows them with `getPublicUrl`. The table limits them to three and lets the policies check the author. |
| **The author always reads their own review** | Only through the activity | Without it, the author could not delete the review after the activity is unpublished. |
### Chat (C13)

| Decision | Alternatives considered | Why |
|---|---|---|
| **One `conversations` table for enrolments and the marketplace**, with a `context` and one id per context (`conversations_one_context`) | One table per context | One chat screen and one list for both. The `CHECK` makes sure each conversation points to exactly one subject. |
| **Only the two accounts read and write a conversation**: the one that made the request (or the buyer) and the provider (or the seller) | Every member of the family group | Team decision (#223): the chat belongs to whoever made the request. |
| **Conversations are opened with `start_enrolment_conversation`**, which returns the existing one | Inserting from the app | The function checks that the caller is part of the request and that the request is pending or accepted, and never creates two conversations for the same request. |
| **Messages are inserted directly**, with only `conversation_id` and `body` granted | A `send_message` function | Supabase Realtime sends the inserted rows to the other side and applies the same policies. The sender (`auth.uid()`) and the time are always set by the database. |
| **An enrolment chat is read-only after the request is rejected or cancelled** | Writing forever / deleting the chat | Team decision (#223): it can only be opened while the request is pending or accepted. The old messages stay readable. |
| **Messages cannot be edited or deleted** | Editing and deleting | Simpler, and both sides always see the same conversation. |
| **`marketplace_item_id` was created without a foreign key, added in a later migration** (`ON DELETE CASCADE`) | Waiting for `marketplace_items` (#182) | The chat was ready first. When the seller deletes an item, its chats go with it. |
| **A sold item cannot start a new chat; existing ones go on** | Closing them after the sale | Team decision: the buyer and the seller may still need to arrange the handover. |

### Map (C3)

| Decision | Alternatives considered | Why |
|---|---|---|
| **The map is a function (`activities_in_bbox`) that reuses the search filters** (`search_activity_matches`) | Its own query with its own filters | The map and the search always show the same activities: published, from approved providers and matching the same filters. |
| **Only the visible area is loaded** | Loading every activity once | The app only receives what is on the screen. The search filters run first and the area is checked on their result, so the spatial index of `addresses.location` is not used; if the number of activities grows a lot, filter by area inside `search_activity_matches`. |
| **Finished activities and events are not shown** | The same as the search | Team decision (#170): a past event is useless on a map. |
| **At most 1000 items, the closest to the centre first, with the total** | No limit | Keeps the answer small when zoomed out; `total_count` lets the app ask the user to zoom in. |

### AI profiles

| Decision | Alternatives considered | Why |
|---|---|---|
| **One profile per provider** (`UNIQUE (provider_id)`), saved with an upsert | Keeping every generated version | The app only shows the current profile; regenerating replaces the draft. History can be added later if needed. |
| **`draft` until the provider approves it** (`status`: `draft` or `approved`) | Publishing the generated text directly | Human in the loop: an LLM can make mistakes, so the provider reviews and edits the text before families see it. `approved_at` is set by a trigger, never by the app. |
| **The Edge Function uses the caller's session**, not the secret key | Writing with the secret key (bypasses RLS) | Every query of the function also goes through RLS, so a provider can only generate its own profile. The LLM key stays in the function's secrets and never reaches the app. |
| **Only the owner reads the table; customers use `public_approved_provider_profiles()`** | Approved rows readable in the table | The table also holds the candidate text under review. The function returns only the approved copy. |
| **Contact data is not sent to the LLM** | Sending the whole sheet | The model only needs what describes the provider; personal contact details stay out of the prompt. |

### AI recommendations (C6)

| Decision | Alternatives considered | Why |
|---|---|---|
| **The cache is per user** (`ai_recommendation_cache.user_id`, `ON DELETE CASCADE`) | A shared cache like `search_summary_cache` | The list depends on the profiles, favourites and enrolments of one family, so sharing it between accounts would mix family data. Deleting the account deletes its cached lists. |
| **The cache and the request counter have no client access** | Letting the owner read their own rows | Like `search_summary_cache`: a user who could write the cache could show fake reasons to a family, and no screen needs to read them. Start closed. |
| **The cache stores only activity ids and reasons** | Storing the prompt or the family signals | The minimum needed to show the list again. The key is a hash, so it holds no readable data about the family. |
| **The rate limit is a function** (`register_ai_recommendation_request`), same as `register_listing_ai_request` | Counting rows in the Edge Function | It locks the account row, so two calls at once cannot both pass the limit. Only calls to the LLM are counted; a cached list is free. |

## provider_profiles

AI-generated public profile of a provider (#29). One per provider.

| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| provider_id | uuid | UNIQUE, default `auth.uid()`, FK `accounts` ON DELETE CASCADE |
| headline | text | ≤ 120 characters |
| description | text | ≤ 2000 characters |
| status | text | `draft` (default), `pending_approval` or `approved` |
| model | text | LLM model used, ≤ 100 |
| generated_at | timestamptz | Last generation |
| approved_at | timestamptz | Set by the `set_profile_approved_at` trigger |
| approved_headline, approved_description | text | Approved copy, set by the same trigger |
| sheet_updated_at | timestamptz | `updated_at` of the sheet used to generate the text, set by a trigger |

- Constraint `provider_profiles_approved_pair_check`: `approved_headline` and
  `approved_description` are both set or both empty.
- RLS:
  - SELECT: only your own. Customers use `public_approved_provider_profiles()`.
  - INSERT: only the owner, only if it is a company, only as `draft`.
  - UPDATE: only the owner.
  - No DELETE.
- Column grants: only `headline`, `description`, `status`, `model` and
  `generated_at` can be updated, so `provider_id` and `approved_at` cannot be
  changed from the app.

## Consequences

- Every schema change is a new migration. Migrations already in `main` are never edited (see *Database* in `mobile/AGENTS.md`).
- After every migration, regenerate `mobile/src/lib/database.types.ts`; `tsc` then lists every place in the app that must change.
- New tables follow the same template: UUID id, owner column with a default, `CHECK` constraints, `REVOKE ALL` + `GRANT`, RLS policies, index on the owner column, and SQL tests impersonating at least two owners and one other account.
- A provider can still have **several technical sheets**. If the team decides that there is only one, add `UNIQUE (provider_id)` with a new migration.
- Saving a sheet with its addresses is not atomic (see above).
- Older addresses keep `number`, `postal_code` and `province` empty until they are completed. Activities that use them stay published and can be edited, but cannot be published again or moved to another type.
- Events (#91) will add their own table; this document, its diagrams and `database.dbml` are updated with it.
