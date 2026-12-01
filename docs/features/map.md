# Feature guide: activities and events map (C3)

Customers see the published activities and events on an OpenStreetMap map. Only the items in the visible area are loaded, with the same filters as the search. This guide explains the backend (#170); the screens (#171–#174) are added here when they are done.

## 1. Rules

- The map shows the same activities as the search: **published**, from providers with an **approved profile**, and they match the **same filters** (it reuses `search_activity_matches`).
- Activities and events that have **finished** (`end_date` before today) are not shown (team decision). Activities without an end date (`whole_year`) are always shown.
- An activity is placed at the **location of its address** (`addresses.location`, #139). Addresses saved before #139 have no location and are not on the map until the provider saves the technical sheet again (team decision).
- Several activities at the same address have the same position: clustering (#172) groups them.
- Only logged-in users can use it.

## 2. API

```ts
const { data, error } = await supabase.rpc("activities_in_bbox", {
  p_min_lng, p_min_lat, // south-west corner of the visible area
  p_max_lng, p_max_lat, // north-east corner
  // optional, the same values as the search
  p_query, p_categories, p_city, p_postal_code,
  p_age_min, p_age_max, p_price_min, p_price_max, p_price_period,
  p_types, // ["event"] or ["whole_year", "temporary"]; empty or null = all
  p_limit, // 500 by default, 1000 at most
});
```

With `react-native-maps`, the corners come from `getMapBoundaries()` (`southWest` and `northEast`), or from the region: `longitude ± longitudeDelta / 2` and `latitude ± latitudeDelta / 2`.

Each row is a marker, with what the preview (#173) needs:

| Column | Content |
|---|---|
| `id` | To open the detail of the activity. |
| `title`, `category` | Name and category. |
| `type` | `whole_year`, `temporary` or `event`: the style of the marker (#174). |
| `start_date`, `end_date` | Dates of temporary activities and events; empty for `whole_year`. |
| `price`, `price_period` | Price and its period. |
| `latitude`, `longitude` | Position of the marker. |
| `total_count` | Every item in the area, also the ones left out by the limit. If it is bigger than the number of rows, the app can say "Zoom in to see all". |

When there are more items than the limit, the ones **closest to the centre** of the area are returned.

### Errors

| Message | When |
|---|---|
| `map_invalid_bounds` | A corner is missing, out of range (longitude −180 to 180, latitude −90 to 90) or the corners are not in order |
| `map_unknown_type` | A type that is not `whole_year`, `temporary` or `event` |
| `search_*` | The same errors as the search filters (for example `search_query_too_short`) |

## 3. Files

| File | Content |
|---|---|
| `supabase/migrations/…_activities_in_bbox.sql` | The function. |
| `supabase/tests/map_bbox.sql` | SQL tests: inside and outside the area, the edge, finished activities, drafts, providers without approval, addresses without location, the limit, the filters and the errors. |
| `mobile/src/lib/database.types.ts` | Regenerated types. |

Run the tests on the local database:

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/map_bbox.sql
```

Every line must start with `ok`.
