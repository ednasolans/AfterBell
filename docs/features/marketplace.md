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

The publish and edit form, the photo upload and a provisional list of the family's own items are in `mobile/src/features/marketplace/` (#183, see section 6). The value lists (`as const` arrays of types and sizes with their labels) are in `types.ts`; their values match the `CHECK` constraints above exactly. The search and filters (#184) are described in section 7, the item detail (#185) in section 8 and the seller actions (#186) in section 9.

## 4. Tests

- `supabase/tests/marketplace_items.sql` (58 checks, rolled back): every constraint (limits at the boundary, price, category, type, sizes by type, photos), column privileges, the seller, another family, a provider and an anonymous user, sold items, delete, deleting the account, and the bucket with its policies. Run it on a clean database; every line must start with `ok`:

  ```bash
  npx supabase db reset
  docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/marketplace_items.sql
  ```

- Types: `npx supabase gen types typescript --local > mobile/src/lib/database.types.ts`, then `npx prettier --write mobile/src/lib/database.types.ts` (the committed file is formatted), `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.
- Storage by hand (optional): in Studio → Storage → `marketplace-photos` the bucket exists and is public; uploading an image to `<user id>/x.jpg` and opening its public URL shows it.

## 5. Pending

- Pagination of the search (#184): the app asks only for the 50 newest items. Add `p_offset` to `search_marketplace_items` and `useInfiniteQuery` when it is needed.
- The text has no index: it is normalised with `unaccent` when searching. If the number of items grows, add a normalised column kept by a trigger with a trigram index, as `activities` has.
- The filter panel and the price slider have not been tried on a physical device yet (dragging inside the scrolling list, iOS and Android).
- Editing a sold item is blocked in the app. The database still allows it.
- Deleting an item also deletes its conversations (#223). The delete dialog does not mention this yet.
- If the app fails between deleting an item and deleting its photos, the files stay in the bucket. The files are not checked against the row either (a path can point to a file that does not exist).
- If the app is closed in the middle of an upload, the files already uploaded stay in the bucket without an item.

## 6. Publish and edit form (#183)

### What was built

- The **Marketplace tab** shows "My items" (photo, title, price, "Sold" label) and a "Sell an item" button. #184 replaced it with the search (section 7): "My items" has its own screen now, and #186 adds the seller actions.
- A **form to publish** an item (`/marketplace-items/new`) and to **edit** it (`/marketplace-items/[id]/edit`), with photos from the library ("Choose photos") or the camera ("Take photo").
- The clothing size is asked only for clothing and the shoe size only for footwear.

### Decisions

- **Photos are uploaded before the row**, because the row needs their paths. If the insert fails, the photos just uploaded are deleted.
- **When editing, removed photos are deleted after the row is updated**, so an item never points to a file that no longer exists.
- **Photo names are `randomUUID()`** (`expo-crypto`): the bucket is public, so the name must not be guessable.
- **iOS HEIC photos are converted to JPEG** (`preferredAssetRepresentationMode: compatible`), and the quality is 0.7. Formats outside JPEG, PNG and WebP, and files over 5 MB, are discarded with a message.
- **Changing the type clears the sizes**, in the form and in the row (`toMarketplaceItemInsert`), so the database constraint is never broken.
- **`currentUserId` moved to `src/lib/`** because ai-profile and marketplace both use it.

### Files

- `src/features/marketplace/`: `types.ts`, `validation.ts`, `format.ts`, `saveErrors.ts`, `api/` (`photoStorage.ts` with the marketplace bucket, mappers, create, update, fetch), `hooks/`, `components/` (`MarketplaceItemForm`, `EditMarketplaceItem`, `MyMarketplaceItems`).
- `src/app/(customer)/marketplace-items/new.tsx` and `[id]/edit.tsx`, `src/app/(customer)/(tabs)/marketplace.tsx` and the two new screens in `src/app/(customer)/_layout.tsx`.
- `src/lib/currentUserId.ts` (moved from `features/ai-profile/api/`).
- `src/test-utils/marketplaceItemFixtures.ts`.

### New dependencies

`expo-image-picker` and `expo-crypto`. Both are included in Expo Go. `app.json` has the `expo-image-picker` plugin with the permission texts.

### How to test

1. Start Supabase (`npx supabase start`) and the app on a phone with a customer account.
2. Open the Marketplace tab: the empty list shows "Sell an item".
3. Publish a clothing item (size 8 years) with photos from the library and the camera. It appears in the list, the bucket has one `.jpg` per photo in `<user id>/`, and the row has their paths.
4. Edit it: change the type to footwear (the clothing size is replaced by the shoe size), enter 38, remove one photo and add another. The row has `clothing_size = NULL` and `shoe_size = 38`, and the removed file is gone from the bucket.
5. Saving without photos or title shows the errors under each field; price `0` is accepted and shown as "Free"; with the camera permission denied, "Take photo" shows a message.
6. A provider account cannot open `/marketplace-items/new`.

## 7. Search and filters (#184)

### What was built

- The **Marketplace tab** is now the search: a search bar with a **Filters** button on its right, and the buttons "Sell an item" and "My items". The button expands a **panel** with every filter in view: **Sport** (checkboxes, the same categories as activities), **Type** (radio buttons: clothing, footwear, instrument, books, accessories and equipment), a **size grid** (only for clothing or footwear) and a **Price** slider with two thumbs. "Apply filters" applies them and folds the panel; "Reset" empties the panel without applying.
- The Filters button says how many filters are applied, and a line under the bar describes them (for example `Football · Clothing · 8 years · 5–40 €`). The items found are listed below in **two columns**, newest first.
- **"My items"** has its own screen (`/marketplace-items/mine`).
- The text and every filter are combined (AND). A text of 1 character is not searched (the message is shown under the bar) but the filters still are.

### API: `search_marketplace_items`

Every argument is optional: `NULL` (or an empty list) means "not applied". Only logged-in users can call it (`authenticated`). Call it with named arguments.

| Argument          | Type      | Meaning                                                               |
| ----------------- | --------- | --------------------------------------------------------------------- |
| `p_query`         | `text`    | Text searched in the title and the description. Blank: no text filter |
| `p_categories`    | `text[]`  | One or several names of the category catalogue (`categories.name`)    |
| `p_type`          | `text`    | One of the six types                                                  |
| `p_clothing_size` | `text`    | One of the clothing sizes                                             |
| `p_shoe_size`     | `integer` | EU shoe size, 16 to 48                                                |
| `p_price_min`     | `numeric` | Lowest price, included                                                |
| `p_price_max`     | `numeric` | Highest price, included                                               |
| `p_limit`         | `integer` | 1 to 100, default 50                                                  |

Invalid values raise an error with SQLSTATE `22023` and a code as the message. The app checks the text before the request and shows the message of each code (`MARKETPLACE_SEARCH_ERROR_MESSAGES`).

| Error                          | When                                 | App message                                                  |
| ------------------------------ | ------------------------------------ | ------------------------------------------------------------ |
| `search_query_too_short`       | 1 character after trimming           | "Type at least 2 characters to search."                      |
| `search_query_too_long`        | more than 100 characters             | "The search can have at most 100 characters."                |
| `search_unknown_category`      | a category is not in the catalogue   | "One of the selected sports does not exist."                 |
| `search_unknown_item_type`     | the type is not in the list          | "The item type is not valid."                                |
| `search_unknown_clothing_size` | the clothing size is not in the list | "The clothing size is not valid."                            |
| `search_invalid_shoe_size`     | outside 16 to 48                     | "The shoe size must be from 16 to 48."                       |
| `search_negative_price`        | a price below 0                      | "Prices cannot be negative."                                 |
| `search_invalid_price_range`   | minimum above maximum                | "The minimum price cannot be higher than the maximum price." |

The price of the items that can be searched: `marketplace_max_price()` has no arguments and returns the highest price of the published items rounded up to whole euros, or `NULL` when nothing is published. It is the top of the price slider. Only logged-in users can call it.

### Decisions

- **A database function, as in activities.** It ignores case and accents ("natacion" finds "Natación"), every word must appear in the title or the description, in any order (at most 5 words), and `%`, `_` and `\` typed by the user are plain text. It is `SECURITY INVOKER` and returns only `published` items, so a sold item is hidden even from its seller.
- **Unknown values give an error** instead of an empty list, so a mistake in the app is visible.
- **Filters in an expandable panel.** The issue asks for chips and dropdowns, but the panel keeps the screen clean and shows every option at once. It is the first thing of the list header, so it scrolls with the page, and it is mounted only while it is open: its draft starts from the applied filters. As in the activity filter panel, nothing is searched until "Apply filters" is pressed; folding the panel with the Filters button discards the draft.
- **Options in view, not selectors.** Sports are checkboxes and the type is a set of radio buttons (only one; pressing it again clears it), in two columns. The sizes are a grid of boxes. They are components of the marketplace (`OptionList`, `SizeGrid`).
- **Price slider with two thumbs** (`@miblanchard/react-native-slider`, step of 1 €): activities use number fields, but here the user asked for a slider. It goes from 0 € to `marketplace_max_price()`, so it follows the data. A thumb at its end means no limit and is not sent, so a more expensive item published later is not left out. Screen readers move each thumb one euro with the increment and decrement actions. The price is hidden when nothing is published (or only gifts); while it loads or if it fails, the rest of the panel can still be used.
- **Two columns of vertical cards** (`MarketplaceItemCard`: square photo, title, price and kind). "My items" keeps the horizontal card (`MarketplaceItemSummary`).
- **Sizes depend on the type**: the clothing size is offered only with clothing and the shoe size only with footwear, and changing the type clears the sizes (`changeTypeFilter`), as the database constraint requires.
- **One list for every state.** Loading, error and "no items" are shown inside the same `FlatList`, so the header (and the open filter panel with its draft) is not rebuilt each time a search starts.
- **One page of 50 items**, newest first. No counter.
- **Shared code.** `SearchBar` moved to `src/components/` (it receives the placeholder and the label as props) and the text limits and messages to `src/lib/searchText.ts`, so the marketplace does not import from the catalog.
- **Indexes:** `marketplace_items_published_created_idx` (the order of the results, published rows only) and `marketplace_items_category_idx` (the sport filter).

### Files

| File                                                                        | What it does                                                                |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `supabase/migrations/20261203175830_search_marketplace_items.sql`           | The function and its indexes                                                |
| `supabase/tests/marketplace_search.sql`                                     | SQL tests (rolled back)                                                     |
| `src/lib/searchText.ts`                                                     | Limits, messages and validation of the search text, shared with the catalog |
| `src/components/SearchBar.tsx`                                              | Moved from `features/catalog/components/`                                   |
| `features/marketplace/api/searchMarketplaceItems.ts`                        | Validate, call the function, map errors and rows                            |
| `features/marketplace/api/fetchMarketplaceMaxPrice.ts`                      | Calls `marketplace_max_price`, the top of the slider                        |
| `features/marketplace/hooks/useSearchMarketplaceItems.ts`                   | Query of the above (`marketplaceKeys.search`)                               |
| `features/marketplace/hooks/useMarketplaceMaxPrice.ts`                      | Query of the top of the slider (`marketplaceKeys.maxPrice`)                 |
| `features/marketplace/filters.ts`, `options.ts`                             | Filter logic (type, count, description, price range) and the options        |
| `features/marketplace/components/MarketplaceSearch.tsx`                     | The search screen                                                           |
| `features/marketplace/components/MarketplaceFilterPanel.tsx`                | The expandable panel with every filter and its draft                        |
| `features/marketplace/components/FiltersButton.tsx`                         | The button that expands the panel, with the count                           |
| `features/marketplace/components/OptionList.tsx`, `SizeGrid.tsx`            | Checkboxes or radio buttons in two columns, and the size grid               |
| `features/marketplace/components/PriceRangeField.tsx`                       | The two-thumb price slider                                                  |
| `features/marketplace/components/MarketplaceItemCard.tsx`                   | The card of an item in the two-column search results                        |
| `features/marketplace/components/MarketplaceItemSummary.tsx`                | The horizontal row of an item in "My items"                                 |
| `src/app/(customer)/marketplace-items/mine.tsx`                             | "My items" screen                                                           |

### New dependencies

`@miblanchard/react-native-slider` (2.6.0): the two-thumb price slider. It is plain JavaScript, with no native code, so it works in Expo Go. It needs the team's agreement and must be mentioned in the pull request. In the tests it is replaced by a plain view in `jest.setup.ts`, because Jest does not transform its ES modules.

### How to test

1. `npx supabase db reset`, then run the SQL tests; every line must start with `ok`:

   ```bash
   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/marketplace_search.sql
   docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/marketplace_items.sql
   ```

2. In `mobile/`: `npx tsc --noEmit`, `npm run lint` and `npm test`.
3. In the app, with two customer accounts, publish a football shirt (clothing, 8 years, 12 €), football boots (footwear, 38, 20 €) and swimming goggles (accessories, 5 €). Open the Marketplace tab:
   - Press **Filters**, check **Football** and press **Apply filters**: the panel folds and only the shirt and the boots are listed. The button says "Filters, 1 active" and a line under the bar says "Football".
   - Open the panel again, choose **Clothing** and the size **8 years**, and apply: only the shirt.
   - Change the type to **Footwear**: the clothing sizes are replaced by the shoe sizes (EU). Choose 38 and apply: the boots.
   - Move the slider, for example to 10 € – 15 €, and apply: only the items in that range. Move the right thumb to the end: there is no maximum.
   - Press **Reset** and then **Apply filters**: everything is back. Change something and fold the panel with **Filters** without applying: nothing changes.
   - Type "natacion" (no accent) and press search: the goggles.
   - Press **My items**: your own list opens, with the sold ones.

## 8. Item detail (#185)

### What was built

- Pressing an item of the search, or a row of **"My items"**, opens its **detail** (`/marketplace-items/[id]`): the photos in a carousel with a `2 / 4` counter, the price, the type and size, the description, and the date it was published. The title of the item is the title of the screen.
- On a published item, **Contact seller** opens or starts a conversation with the seller (#227).
- The seller sees its actions instead (section 9).
- An item that was deleted, or sold to someone else, shows "This item is no longer available.".

### Decisions

- **Whether the item is mine is decided in `api/`** (`fetchMarketplaceItemDetail` compares `seller_id` with the logged-in user), so the feature does not import from `auth`.
- **`maybeSingle()` instead of `single()`:** RLS hides sold items from everyone but their seller, so an item can disappear between the search and the tap. That is an empty result, not an error. The edit form keeps `fetchMarketplaceItem`.
- **Its own query key** (`marketplaceKeys.view(id)`): the edit form reads the same row with another shape. Both start with `marketplaceKeys.all`, so saving an edit refreshes the detail.
- **The footer comes from the screen** (`renderFooter`), as in the activity detail, so the screen can use the chat feature for the button.
- **Photo carousel without new dependencies:** a horizontal `ScrollView` with `pagingEnabled`. The counter changes when a swipe stops (`onMomentumScrollEnd`).
- **The date is the local day** of `created_at` (`toIsoDate`), never `toISOString()`.
- No data about the seller is shown: accounts have no name.

### Files

| File | What it does |
| --- | --- |
| `features/marketplace/api/fetchMarketplaceItemDetail.ts` | Reads the item with `maybeSingle()` and decides `isMine` |
| `features/marketplace/hooks/useMarketplaceItemDetail.ts` | Query of the above (`marketplaceKeys.view`) |
| `features/marketplace/components/MarketplaceItemDetail.tsx` | The detail, with its four states and `renderFooter` |
| `components/PhotoCarousel.tsx` | Photos one per page with the counter (shared with the reviews) |
| `features/marketplace/format.ts` | `formatItemPublishedDate` |
| `src/app/(customer)/marketplace-items/[id]/index.tsx` | Detail screen: title in the header, edit and contact |

### How to test

1. In `mobile/`: `npx tsc --noEmit`, `npm run lint` and `npm test`.
2. With two customer accounts (A sells, B buys), A publishes an item with three photos and a description.
3. B opens the Marketplace tab and presses the item: the title is in the header, the photos change with a swipe and the counter follows (`1 / 3`, `2 / 3`…), and price, type and size, description and date are shown. "Contact seller" opens the conversation for that item.
4. A opens the same item from the search and from "My items": "Edit item" instead of "Contact seller"; editing and going back shows the new values.

## 9. My items and mark as sold (#186)

### What was built

- Every row of **"My items"** and the detail of an item of one's own show the seller actions: **Edit**, **Mark as sold** and **Delete** for a published item; **Publish again** and **Delete** for a sold one.
- In **"My items"** each item is one card: the photo and data with **Mark as sold** at the right (where a sold item shows its "Sold" label), and below the other buttons in one row. In the detail the buttons are all in one row.
- "Mark as sold" asks for confirmation: the item leaves the search for every other family. "Publish again" does not ask. "Delete" asks, and then removes the row and its photos.
- "My items" lists the published items first and the sold ones at the end, newest first in each group.
- The detail of a sold item of one's own shows a "Sold" label next to the price. Deleting the item from its detail goes back to the previous screen.

### Decisions

- **One component for both places** (`SellerItemActions`), with its own mutations, so each row shows its own spinner and error.
- **A sold item cannot be edited from the app:** the button is hidden. Publish it again to edit it.
- **The photos to delete come from the deleted row** (`delete().select("photos")`), not from the screen, so they are the paths saved at that moment. They are removed after the row, as when editing.
- **The delete mutation does not wait for the refetch.** TanStack Query only calls the `onSuccess` of `mutate` while the component is mounted; waiting would first show the detail as "no longer available", unmount the button and never go back.
- **Order of "My items":** `order("status")` then `order("created_at", desc)`: "published" sorts before "sold".
- No database changes: the status, the delete and RLS come from #182, and `search_marketplace_items` already returns only published items.

### Files

| File | What it does |
| --- | --- |
| `features/marketplace/api/changeMarketplaceItemStatus.ts` | `published` ↔ `sold`, fails if no row changed |
| `features/marketplace/api/deleteMarketplaceItem.ts` | Deletes the row, then its photos |
| `features/marketplace/api/fetchMyMarketplaceItems.ts` | Published first, then sold |
| `features/marketplace/hooks/useChangeMarketplaceItemStatus.ts`, `useDeleteMarketplaceItem.ts` | Mutations; both refresh `marketplaceKeys.all` (lists, detail and search) |
| `features/marketplace/components/SellerItemActions.tsx` | The row of buttons, with the confirmation of deleting and its errors |
| `features/marketplace/components/MarkAsSoldButton.tsx`, `ActionButton.tsx` | The button that marks as sold (with its confirmation), and the small button both use |
| `features/marketplace/components/MyMarketplaceItems.tsx`, `MarketplaceItemDetail.tsx` | Use `SellerItemActions`; the detail shows "Sold" |
| `src/app/(customer)/marketplace-items/mine.tsx`, `[id]/index.tsx` | Open the edit form; go back after deleting |

### How to test

1. In `mobile/`: `npx tsc --noEmit`, `npm run lint` and `npm test`.
2. With two customer accounts (A sells, B buys), A publishes two items.
3. A opens **My items**: each row has Edit, Mark as sold and Delete. A presses **Mark as sold** on one and confirms: the row shows "Sold", moves to the end, and offers Publish again and Delete (no Edit).
4. B searches in the Marketplace tab: the sold item is not listed. A does not find it in the search either.
5. A presses **Publish again**: B finds it again (pull the search again or reopen the tab).
6. A opens an item from My items, presses **Delete** and confirms: the app goes back, the item is gone from the list, and its files are gone from `marketplace-photos/<A's user id>/` in Studio.
7. A opens a sold item: "Sold" next to the price, no Edit.

## 10. AI listing from a photo (#187)

### What was built

- In the form to sell an item, once a photo is picked, the button **Fill in with AI from the photo** sends the first new photo to the `generate-listing-from-photo` Edge Function.
- A vision LLM proposes the title, type, sport (category) and a short description, in the language of the app. Only empty fields are filled: what the seller wrote always wins. The price is never suggested.
- Nothing is saved or published: the seller reviews the form and presses Publish. If the item is not recognised, the AI fails or the limit is reached, a message says so and the form stays as it was.

### Decisions

- The photo goes in base64 in the body (no upload first, no new native library: no new development build). The function accepts the same formats and size as the bucket (JPEG, PNG, WebP, 5 MB).
- Cache by SHA-256 of the photo, language, categories and prompt version, for 7 days (`listing_ai_cache`). No photo is stored, only the hash and the answer. "Not recognised" is cached too.
- Rate limit per user (`listing_ai_requests`, `register_listing_ai_request()`); cached answers do not count. Both tables are only for the service role.
- `MARKETPLACE_AI_ENABLED=false` turns it off without a deploy. Other secrets: `MARKETPLACE_AI_MAX_REQUESTS` (10) and `MARKETPLACE_AI_WINDOW_MINUTES` (60). The LLM is the same as the other functions (`LLM_*`); the model must accept images.
- The answer is validated: unknown types or categories become empty, and texts with links, contact data or markup are rejected.

### Files

- `supabase/migrations/20261207220000_create_listing_ai_tables.sql`, `supabase/tests/listing_ai.sql`
- `supabase/functions/_shared/listingFromPhoto.ts` (prompt and validation), `_shared/llm.ts` (messages with an image)
- `supabase/functions/generate-listing-from-photo/` (`handler.ts`, `repository.ts`, `index.ts`) and its tests
- `mobile/src/features/marketplace/api/generateListingFromPhoto.ts`, `components/AiListingButton.tsx`, `fillEmptyFields` in `hooks/useMarketplaceItemForm.ts`

### How to test

1. `npx supabase migration up`, then `Get-Content supabase/tests/listing_ai.sql | docker exec -i supabase_db_AfterBell psql -U postgres -d postgres`: every line starts with `ok`.
2. `npx supabase functions serve --env-file supabase/functions/.env` with the `LLM_*` secrets.
3. In the app: Marketplace → Sell an item → add a photo of an item → Fill in with AI. Try also a photo without a clear item, and the same photo twice (`cache_hit` in the log).
4. `deno test --allow-env` in `supabase/functions`; `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.

## 11. Remove the background of a photo (#188)

### What was built

- In the form to sell or edit an item, every photo just picked has a wand button. It sends the photo to the `remove-photo-background` Edge Function and the photo is replaced by the same photo without background (PNG with transparency).
- The seller chooses: the same button becomes **Restore the original** until the form is saved. Nothing is uploaded until the seller presses Publish or Save.
- If the server is off, slow or over the limit, a message says so and the original photo stays.

### Decisions

- Open source, no paid API: [rembg](https://github.com/danielgatis/rembg) (MIT) in its own HTTP server (`rembg s`, `POST /api/remove`). In development it runs on the team's computer; for the demo, in a free Hugging Face Space. The Edge Function only needs its URL.
- Model `u2net` by default (Apache 2.0). `birefnet-general` (MIT) gives better edges but is slower on a CPU. Do not use `bria-rmbg`: its licence is non-commercial.
- The app never calls rembg directly: the Edge Function checks the session and the rate limit (`photo_background_requests`, `register_photo_background_request()`, only for the service role). Its own table, so removing backgrounds does not use up the AI listing limit.
- The photo goes in base64, like #187. The result comes back in base64 and stays in memory as a `data:` URI until the upload (`lib/photoData.ts`), so no new native library is needed. A result bigger than the bucket accepts (5 MB) is `UNAVAILABLE`.
- No cache: the result is an image, too big to keep in the database, and the seller decides if it is kept.
- Only photos picked now: a saved photo would need to be downloaded first. The option is a prop of `PhotosEditor` (`removeBackground`), so reviews could use it later.
- Secrets: `REMBG_URL` (required), `REMBG_MODEL` (`u2net`), `REMBG_TOKEN` (optional, e.g. a private Space), `PHOTO_BACKGROUND_ENABLED=false` to turn it off, `PHOTO_BACKGROUND_MAX_REQUESTS` (20) and `PHOTO_BACKGROUND_WINDOW_MINUTES` (60).

### Files

- `supabase/migrations/20261210180000_create_photo_background_requests.sql`, `supabase/tests/photo_background.sql`
- `supabase/functions/_shared/rembg.ts` (client), `_shared/photoInput.ts` (photo validation, shared with #187)
- `supabase/functions/remove-photo-background/` (`handler.ts`, `repository.ts`, `index.ts`) and its tests
- `mobile/src/features/marketplace/api/removePhotoBackground.ts`, `mobile/src/lib/photoData.ts`, the `removeBackground` prop of `mobile/src/components/PhotosEditor.tsx`

### How to test

1. `pip install "rembg[cpu,cli]"` and `rembg s --host 0.0.0.0 --port 7000`. The first call downloads the model (about 170 MB).
2. In `supabase/functions/.env`: `REMBG_URL=http://host.docker.internal:7000` (the functions run in Docker).
3. `npx supabase migration up`, then `Get-Content supabase/tests/photo_background.sql | docker exec -i supabase_db_AfterBell psql -U postgres -d postgres`: every line starts with `ok`.
4. `npx supabase functions serve --env-file supabase/functions/.env`.
5. In the app: Marketplace → Sell an item → add a photo → wand button → the photo has no background → Restore the original → wand again → Publish. Stop rembg and try again: a message says it is not available and the photo stays.
6. `deno test --allow-env` in `supabase/functions`; `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.
