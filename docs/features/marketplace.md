# Feature guide: marketplace items in the backend (C5, #182)

Families sell second-hand material (clothing, footwear, instruments, books, accessories and equipment) to other families. This guide explains the rules of the table `marketplace_items`, the photo bucket, how the app must use them and how to test them. The screens come in #183–#186.

## 1. Rules

- **Only customer accounts sell.** Providers cannot create items or upload photos. Every logged-in user reads the published items; users without a session (`anon`) read nothing.
- **Two states: `published` and `sold`.** An item is created as `published` (the app does not send `status` when it inserts). The seller can mark it as sold and publish it again. A sold item is hidden from everyone except its seller, so it disappears from the search without the app filtering it.
- **The seller can change and delete its items**, nobody else can (RLS: a change or delete on another seller's item affects 0 rows and gives no error). `seller_id`, `id` and `created_at` are never sent and cannot be changed.
- **`category` is one of the activity categories** (foreign key to `categories`), so the search chips are the same sports as in activities. Instruments use `music`.
- **`type`:** `clothing`, `footwear`, `instrument`, `books`, `accessories` or `equipment`.
- **Sizes depend on the type** (`marketplace_item_size_matches_type`):

  | Type | `clothing_size` | `shoe_size` |
  |---|---|---|
  | `clothing` | required: `2y`, `4y`, `6y`, `8y`, `10y`, `12y`, `14y`, `16y`, `xs`, `s`, `m`, `l`, `xl`, `xxl` | must be empty |
  | `footwear` | must be empty | required: whole number from 16 to 48 (EU) |
  | the rest | must be empty | must be empty |

- **Limits:** title 1–80 characters (not blank); description empty (`NULL`) or 1–1000 characters (never `''`); price from `0` (a gift) with two decimals.
- **Photos:** 1 to 5 paths in the `photos` column, each one `<seller_id>/<name>.<jpg|jpeg|png|webp>` (the name has letters, digits, `_` or `-`). The database rejects a path in another seller's folder.

## 2. API

Table and bucket come from `20261130190421_create_marketplace_items.sql`.

| Operation | How | Notes |
|---|---|---|
| Create | `insert` of `title`, `description`, `price`, `category`, `type`, `clothing_size`, `shoe_size`, `photos` | Do not send `seller_id` or `status`: PostgreSQL rejects the whole statement with "permission denied". Upload the photos first, then insert the item with their paths. |
| Search / list | `select` with `.eq("status", "published")` | The filter is needed because the seller also reads its own sold items. |
| My items | `select` with `.eq("seller_id", user.id)` | Includes sold items. This is a filter, not a security measure. |
| Edit | `update` of the same columns, plus `status` | Add `.select("id")` and throw if no row was changed: someone else's item changes 0 rows without an error. Send the sizes of the new type and `null` for the other one when the type changes. |
| Mark as sold | `update` of `status` | `published` ↔ `sold`. |
| Delete | `delete` + `.select("id")` | Remove its photos too (see below). |
| Upload a photo | `supabase.storage.from("marketplace-photos").upload("<seller_id>/<unique-name>.jpg", file, { contentType })` | **Do not use `upsert`:** there is no update policy. A photo is replaced by uploading a file with a new name and deleting the old one. Use unique names (for example a UUID). |
| Photo URL | `supabase.storage.from("marketplace-photos").getPublicUrl(path)` | The bucket is public: no signed URL needed. |
| Delete photos | `supabase.storage.from("marketplace-photos").remove([paths])` | Deleting the row **does not delete the files**: the app removes them (when deleting an item, and when the seller removes a photo while editing). |

Bucket `marketplace-photos`: public, 5 MB per file, only `image/jpeg`, `image/png` and `image/webp`. Nobody can list it. Customers upload and delete only inside the folder named with their own user id.

## 3. App

Nothing in the app uses it yet. The migration only adds the types to `mobile/src/lib/database.types.ts`. The value lists (`as const` arrays of types and sizes with their labels) are created by #183 when the form needs them; their values must match the `CHECK` constraints above exactly.

## 4. Tests

- `supabase/tests/marketplace_items.sql` (58 checks, rolled back): every constraint (limits at the boundary, price, category, type, sizes by type, photos), column privileges, the seller, another family, a provider and an anonymous user, sold items, delete, deleting the account, and the bucket with its policies. Run it on a clean database; every line must start with `ok`:

  ```bash
  npx supabase db reset
  docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/marketplace_items.sql
  ```

- Types: `npx supabase gen types typescript --local > mobile/src/lib/database.types.ts`, then `npx prettier --write mobile/src/lib/database.types.ts` (the committed file is formatted), `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.
- Storage by hand (optional): in Studio → Storage → `marketplace-photos` the bucket exists and is public; uploading an image to `<user id>/x.jpg` and opening its public URL shows it.

## 5. Pending

- Value lists and labels in the app, the form and the photo upload (#183).
- Text search and filters by sport, type and size (#184). Add the indexes that those queries need then.
- Seller side of the screens: my items, mark as sold and delete with its photos (#186).
- Chat (#223): `conversations.marketplace_item_id` has no foreign key yet. It goes in a later migration, and it must choose `ON DELETE CASCADE` or `NO ACTION`, because sellers can delete items. `my_conversations` must read the title of the item itself (it is `SECURITY DEFINER`), because a buyer cannot read a sold item through the table.
- If the app fails between deleting an item and deleting its photos, the files stay in the bucket. The files are not checked against the row either (a path can point to a file that does not exist).
