# Feature guide: reviews of activities (C10)

Families who were accepted in an activity rate it from 1 to 5, can write a text and add up to three photos. The detail of the activity shows the reviews, and the cards show the average rating. This guide explains the backend (#206); the screens (#207 and #208) are added here when they are done.

## 1. Rules

- Only a **family with a request that is accepted now** can review an activity (team decision). A request that was accepted and later cancelled does not count.
- **One review per family and activity** (team decision), not per account: if two parents share a family group, only one of them can review, and the other one sees it as the review of their family.
- **Only the account that wrote the review can edit or delete it** (team decision). The other members of the family and the provider cannot. The author can still see and delete it after the activity is unpublished.
- Rating from **1 to 5**, an optional text of up to **1000 characters** (without spaces around it) and up to **three photos**.
- **Providers cannot review**, and cannot change or delete the reviews of their activities.
- Reviews are shown **without the name of the author** (team decision): the screens show "Verified family". Accounts have no name; adding one is pending a team decision.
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
