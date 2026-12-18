# Feature guide: reviews of activities (C10)

Families who were accepted in an activity rate it from 1 to 5, can write a text and add up to three photos. The detail of the activity shows the reviews, and the cards show the average rating. This guide explains the backend (#206), the screen to write a review (#207) and the reviews in the detail and the average rating on the cards (#208).

## 1. Rules

- Only a **family with a request that is accepted now** can review an activity (team decision). A request that was accepted and later cancelled does not count.
- **One review per family and activity** (team decision), not per account: if two parents share a family group, only one of them can review, and the other one sees it as the review of their family.
- **Only the account that wrote the review can edit or delete it** (team decision). The other members of the family and the provider cannot. The author can still see and delete it after the activity is unpublished.
- Rating from **1 to 5**, an optional text of up to **1000 characters** (without spaces around it) and up to **three photos**.
- **Providers cannot review**, and cannot change or delete the reviews of their activities.
- Reviews are shown **without the name of the author** (team decision): the screens show "Verified family". Accounts have no name; adding one is pending a team decision.
- The database also keeps the author and family identifiers private (#198). The read RPCs return only the ownership flags for the caller, and RLS still filters visible reviews.
- Logged-in users read the reviews of the activities they can see: published ones, and the provider its own. Visitors without an account cannot read them.

## 2. API

### Writing (#207)

| What | How |
|---|---|
| Know if the family can review, or its review | `supabase.rpc("my_activity_review", { p_activity_id })` returns one row: `review_id`, `rating`, `body` and `photo_paths` (empty if there is no review yet), `is_mine` (the logged-in account wrote it, so it can edit it) and `can_review` (the family can write one now). |
| Create | `supabase.from("activity_reviews").insert({ activity_id, rating, body }).select("id").single()`. Only these three columns can be sent; the author, the family and the dates are set by the database. |
| Edit | `supabase.from("activity_reviews").update({ rating, body }).eq("id", reviewId)` |
| Delete | `supabase.from("activity_reviews").delete().eq("id", reviewId)`. Delete the photo files first (see below). |

### Photos

The photos are in the **public bucket `review-photos`** (team decision), always in the folder of their review: `<review_id>/<file name>`. Images only (JPEG, PNG or WebP) of up to 5 MB. Logged-in users can read every file of the bucket (they are public anyway, and the Storage API needs it to remove a file); only the author of the review can upload or delete files in its folder.

Reviews do not use the marketplace bucket (`marketplace-photos`, #182): the folders and the permissions are different (per review here, per seller there). The photo picker and the upload code of the marketplace (#183) can be reused by passing the bucket and the path.

1. Create or save the review, to have its id.
2. Upload the file: `supabase.storage.from("review-photos").upload(`${reviewId}/${fileName}`, file)`. Only the author of the review can upload to its folder.
3. Save the row: `supabase.from("activity_review_photos").insert({ review_id, storage_path, position })`, with `position` 1, 2 or 3.
4. Show it with `supabase.storage.from("review-photos").getPublicUrl(path)`.

To remove a photo, delete the file (`storage.from("review-photos").remove([path])`) and then its row. Deleting a review deletes its photo rows, but **not the files**: Supabase does not allow deleting files from SQL, so the app removes them before deleting the review.

### Reading (#208)

| What | How |
|---|---|
| Reviews of an activity | `supabase.rpc("list_activity_reviews", { p_activity_id, p_limit?, p_offset? })`, newest first: `id`, `rating`, `body`, `photo_paths` (in order), `is_mine`, `is_my_family`, `created_at`, `updated_at`. 20 by default, 100 at most. |
| Rating of the cards | `supabase.rpc("activity_ratings", { p_activity_ids })` with the ids of the activities on the screen: `activity_id`, `average_rating` (one decimal) and `review_count`. Activities without reviews are not returned. |

### Errors

| Message | When |
|---|---|
| `Only families accepted in this activity can review it` | The family has no accepted request for the activity |
| `Your family has already reviewed this activity` | Another account of the family, or the same one, already reviewed it |
| `Only families can review activities` | A provider tries to review |
| `new row for relation "activity_reviews" violates check constraint "activity_reviews_rating_check"` | Rating outside 1–5 |
| `new row for relation "activity_reviews" violates check constraint "activity_reviews_body_check"` | Empty text, spaces around it or more than 1000 characters (send `null` for no text) |
| `new row for relation "activity_review_photos" violates check constraint "activity_review_photos_position_check"` | A fourth photo |
| `duplicate key value violates unique constraint "activity_review_photos_one_per_position"` | Two photos in the same position |
| `new row violates row-level security policy for table "objects"` | Uploading a file to the folder of someone else's review |

## 3. Files

| File | Content |
|---|---|
| `supabase/migrations/…_create_activity_reviews.sql` | Tables, policies, privileges, bucket and functions. |
| `supabase/tests/activity_reviews.sql` | SQL tests: who can review, one per family, editing and deleting, photos and files, reading and the average rating. |
| `mobile/src/lib/database.types.ts` | Regenerated types. |

Run the tests on the local database:

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/activity_reviews.sql
```

Every line must start with `ok`.

## 4. Writing a review (#207)

### Where the family writes it

- **My requests:** every request that is **accepted** has a "Review the activity" button, also when the activity is no longer available (finishing an activity is when it makes sense to review it).
- **Activity detail:** the section "Your review", under the enrolment.
- Both open the screen `/activities/[id]/review`, which writes, edits and deletes the review.

What the detail section shows (`MyActivityReviewSection`, from `my_activity_review`):

| State | What it shows |
|---|---|
| Loading | A spinner |
| Error | The message and "Try again" |
| No review and the family cannot review | Nothing |
| No review and the family can review | A text and the button "Write a review" |
| Review of the logged-in account | The stars, the text and "Edit review" |
| Review of another member of the family | "Your family has already reviewed this activity." |

The detail does not show the photos: the list of reviews with photos is #208.

What the screen shows (`ActivityReviewEditor`):

| State | What it shows |
|---|---|
| Loading / error | `LoadingView` / `ErrorView` with retry |
| No review and the family cannot review | "Only families accepted in this activity can review it." |
| Review of another member of the family | "Your family has already reviewed this activity." (read only) |
| Review of the logged-in account | The form with its values, "Save changes" and "Delete review" |
| No review and the family can review | The empty form and "Publish review" |

### How it saves

- **Create** (`createActivityReview`): the review is saved first, because the photos go in the folder of its id; then the files are uploaded and their rows saved. If something fails with the photos, the uploaded files and the review are deleted, so it does not stay half saved. The generated type of the insert requires `family_group_id`, which a trigger fills: the insert has a local cast with a comment.
- **Edit** (`updateActivityReview`): the rating and the text are changed, the rows of the removed photos are deleted, and the new photos are uploaded and saved; the removed files are deleted last. The table does not allow changing a `position`, so the photos that stay keep theirs and the new ones take the free ones (`freePhotoPositions`): after editing, the order may differ from the one in the editor.
- **Delete** (`deleteActivityReview`): the files are removed **before** the review (afterwards the storage policy no longer lets the author delete them). The paths are read from the database, not from the screen.
- The messages of the database (and of the api) are translated in `reviewErrors.ts`; any other error shows a generic text.

### Shared photo code

The photo code of the marketplace was moved so both features use it: `src/lib/photos.ts` (types and the upload error), `src/lib/photoPicker.ts`, `src/lib/photoStorage.ts` (receives the bucket and the folder) and `src/components/PhotosEditor.tsx` (receives the title, the help, the maximum and the bucket). `features/marketplace/api/photoStorage.ts` is a thin wrapper that fixes the marketplace bucket.

### Files

| File | Content |
|---|---|
| `src/features/reviews/types.ts`, `validation.ts` | Form and review types, limits (rating 1–5, text of 1000, 3 photos) and validation. |
| `src/features/reviews/photoPositions.ts` | Free positions for the new photos. |
| `src/features/reviews/reviewErrors.ts` | Messages of the errors, translated. |
| `src/features/reviews/api/` | `fetchMyActivityReview`, `createActivityReview`, `updateActivityReview`, `deleteActivityReview`, `insertReviewPhotoRows` and the mappers. |
| `src/features/reviews/hooks/` | `useMyActivityReview`, the three mutations (they refresh `reviewKeys.all` on success) and `useActivityReviewForm`. |
| `src/features/reviews/components/` | `StarRating`, `ActivityReviewForm`, `DeleteReviewButton`, `ActivityReviewEditor`, `MyActivityReviewSection`. |
| `src/app/(customer)/activities/[id]/review.tsx` | The screen. The detail moved to `activities/[id]/index.tsx`. |
| `src/test-utils/reviewFixtures.ts` | Data for the tests. |

### How to test

1. Start Supabase (`npx supabase start`, then `npx supabase migration up --include-all` if the reviews migration is not applied) and the app.
2. With a family account that has an **accepted** request: *My requests* → "Review the activity". Publish 4 stars, a text and two photos. Go back to the activity: "Your review" shows the 4 stars and the text.
3. Edit it: remove a photo, add another and change the rating. In Studio, `activity_review_photos` has two rows with different positions and the removed file is no longer in `review-photos`.
4. Delete it and confirm: the review, its rows and its files are gone, and the detail offers "Write a review" again.
5. With another account of the **same family**: the detail and the screen say that the family has already reviewed the activity and offer no editing.
6. With a family without an accepted request: the detail shows no section, and opening `/activities/<id>/review` explains that only accepted families can review.
7. Check that creating and editing a marketplace item with photos still works.

### Pending

- If removing the files fails when a review is deleted, they stay in the bucket (best effort, like the marketplace).
- After editing, the order of the photos may differ from the one in the editor.

## 5. Reviews in the detail and ratings on the cards (#208)

### Where the average is shown

The average rating is shown on the customer cards (home, search, favourites, recommendations), on the map preview, on the activities list of the provider and under the title of the detail. `RatingSummary` draws it:

- On a card: `★ 4,3 (12)`. Under the title of the detail: `★ 4,3 · 12 reviews`. The decimal separator is always a comma.
- An activity without reviews shows "No reviews".
- While the rating loads, or if loading it fails, nothing is shown: a missing average must not block the card.
- Favourites that are no longer available show no average.

Each list asks for the ratings of all its activities with **one** request (`useActivityRatings(ids)`, which calls `activity_ratings`). Its query key starts with `"reviews"`, so any change of a review (`reviewKeys.all`) refreshes the averages too. `ratingOf(ratings, id)` tells apart "not known yet" (`undefined`) from "no reviews" (`null`).

### Reviews in the detail

`ActivityReviewsSection` goes after "Your review" in the detail. It shows the average and the 3 newest reviews (`LATEST_REVIEWS_COUNT`); when the activity has more than 3 it shows "See all reviews", which opens `/activities/[id]/reviews` (`ActivityReviewsList`, 20 reviews per page, `REVIEWS_PAGE_SIZE`). Both handle loading, error with retry and "There are no reviews yet.".

A review (`ReviewItem`) shows "Verified family" (the author is never shown), the stars, the date and "(edited)" when it was changed, the text and the photo thumbnails. Tapping a thumbnail opens `ReviewPhotosViewer`, a full-screen modal with the `PhotoCarousel` starting at that photo.

### Shared code

| File | Content |
|---|---|
| `src/lib/ratings.ts` | `ActivityRating` and `formatRating`. |
| `src/lib/activityRatings.ts` | `fetchActivityRatings`. |
| `src/lib/useActivityRatings.ts` | `useActivityRatings` and `ratingOf`. |
| `src/components/RatingSummary.tsx` | The average, as a card or as a detail. |
| `src/components/PhotoCarousel.tsx` | Moved from the marketplace; receives the bucket and the first photo. |

### Files

| File | Content |
|---|---|
| `src/features/reviews/api/fetchActivityReviews.ts`, `toActivityReview.ts` | `list_activity_reviews` and its mapper (no author, no `is_mine`). |
| `src/features/reviews/hooks/` | `useLatestActivityReviews`, `useActivityReviews` (infinite query) and the keys `latest` and `list`. |
| `src/features/reviews/components/` | `ActivityReviewsSection`, `ActivityReviewsList`, `ReviewItem`, `ReviewPhotosViewer`. |
| `src/app/(customer)/activities/[id]/reviews.tsx` | The screen with all the reviews. |

### How to test

1. With two families accepted in an activity, each publishes a review (one with photos). One edits theirs.
2. In home, search, favourites, recommendations and the map, the card shows `★ x,x (2)`; an activity without reviews shows "No reviews".
3. In the detail: the average under the title, the "Reviews" section, "Verified family" and "(edited)" in the edited one. Tapping a thumbnail opens the photos and they can be closed.
4. With more than 3 reviews "See all reviews" appears; the screen loads more at the end of the list (with more than 20).
5. As a provider, the list of activities shows the average.
6. Publishing, editing or deleting a review updates the averages of the cards and the detail.
7. The detail of a marketplace item still shows its photo carousel.

### Pending

- Not tried on a device: the first photo of the viewer (`contentOffset` of the carousel), the layout of the viewer and the paging at the end of the list.
- The reviews do not show who wrote them (team decision).
