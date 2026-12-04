# Feature guide: activities and events map (C3)

Customers see the published activities and events on an OpenStreetMap map. Only the items in the visible area are loaded, with the same filters as the search. This guide explains the backend (#170), the map tab (#171), the clustering (#172), the preview and filters (#173) and the markers per type (#174).

## 1. Rules

- The map shows the same activities as the search: **published**, from providers with an **approved profile**, and they match the **same filters** (it reuses `search_activity_matches`).
- Activities and events that have **finished** (`end_date` before today) are not shown (team decision). Activities without an end date (`whole_year`) are always shown.
- An activity is placed at the **location of its address** (`addresses.location`, #139). Addresses saved before #139 have no location and are not on the map until the provider saves the technical sheet again (team decision).
- Several activities at the same address have the same position: they are shown as one point with their number (#172).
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

The app shows each code translated to the language of the interface (`mapErrorMessage` in `mapApi.ts`; the filter codes come from `searchFilterErrorMessage`). Any other failure, such as no connection, shows "The activities of the map could not be loaded."

## 3. Map tab (#171)

The **Map** tab of customers (`src/app/(customer)/(tabs)/map.tsx`) shows a map of OpenStreetMap data with a marker for every activity and event of the visible area.

- **Where it opens:** around the phone (about 5 km), with the location permission that the app already asks for the family town. Without permission, or when the position cannot be read, it opens on Barcelona and its area. The position is asked once per session.
- **Tiles:** the humanitarian style (HOT) of OpenStreetMap France (`https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png`) with `UrlTile` of `react-native-maps`. It is OpenStreetMap data with softer colours than the standard OSM style, and it needs no API key. Android hides the Google base map with `mapType="none"` and iOS replaces the Apple one with `shouldReplaceMapContent`, so only these tiles are seen. Maximum zoom 19. The tiles are 256 px (there are no retina tiles), so they are a little less sharp. CARTO Voyager was tried first, but it now needs an API key and shows "API KEY REQUIRED" without one. A nicer style with retina tiles (Stadia Maps Alidade Smooth or MapTiler) needs a free API key: pending the team's decision.
- **Attribution:** "© OpenStreetMap contributors" and "Style: HOT" in the bottom right corner, always visible (required by the OSM licence and the terms of the tiles). Each part opens its page (openstreetmap.org/copyright and hotosm.org).
- **Loading:** when the customer stops moving the map (`onRegionChangeComplete`, plus 300 ms), the app calls `activities_in_bbox` with the corners of the visible area. The corners are rounded outwards to 0.001° (about 100 m), so moving the map a little uses the cached markers. The markers of the previous area stay while the new ones load, with a small spinner.
- **Markers:** one per activity when the map is close, with the colour and icon of its type (section 6); tapping it shows its preview (section 5). Far away they are grouped (section 4). If `total_count` is bigger than the number of markers, a banner says "Zoom in to see all the activities".
- **Errors:** a banner with the message; tapping it tries again. The map stays usable.
- **Filters:** the same as the search, above the map (section 5).
- **Web:** not supported (`react-native-maps` only works on Android and iOS); the app is only used on phones.

`react-native-maps` is included in Expo Go, so no development build is needed. A standalone Android build would need a Google Maps API key, even though the Google tiles are not shown. The OpenStreetMap France tile server is free and run by volunteers: it is fine for the project, but an app with many users needs its own tile provider.

## 4. Clustering (#172)

Like Airbnb: far away, nearby activities are grouped in a circle with their number ("12"). Zooming in splits it into smaller groups ("5", "4", "3") and, at the end, into single markers. It uses [Supercluster](https://github.com/mapbox/supercluster), a JavaScript library (it works in Expo Go).

| What the map draws | When | Tapping it |
|---|---|---|
| **Single** marker (pin) | One activity alone in its position. | Shows its preview card (section 5). |
| **Place**: circle with the number | Several activities at exactly the same position (the same address). They never split, however close the map gets. | Shows the list of its activities (section 5). It does not zoom: it would not split them. |
| **Cluster**: circle with the number | Activities of nearby positions while the map is far. | Zooms in, centred on it, to the level where it splits (`getClusterExpansionZoom`). |

- **How it works** (`clusters.ts`): the loaded activities are first grouped by exact position (places), and the places are loaded in a Supercluster index. The index is built once per load of the area; moving the map only reads it, without requests to the database. The groups follow the map at once, while the request of the new area waits for the debounce.
- **Number:** a cluster counts **activities**, not positions: a cluster of a place with 3 activities and another one with 1 shows "4".
- **Settings:** `radius: 80` (Supercluster pixels, about 40 points on a phone, the size of a marker) and `maxZoom: 16`: from zoom 17 (streets) positions are not grouped. The zoom comes from the region and the width of the screen: `log2(360 × width / (256 × longitudeDelta))`.
- **Size:** the circle grows with the number: 32 points (fewer than 10), 40 (10 to 49) and 48 (50 or more).
- **Mix:** each cluster and place knows whether it has only activities (`whole_year` and `temporary`), only events or both (`mix`: `activities`, `events`, `mixed`). Each one has its colour (section 6).
- **Limit:** the clusters only count the loaded activities (the 500 closest to the centre). When there are more, the "Zoom in to see all" banner is still shown.
- **Android:** a marker with its own view is drawn as an image. With `tracksViewChanges` off from the start it can be blank, so it stays on for 500 ms after the circle appears. The map gives the circle a new key when its number changes, so it is drawn again.

**Dependency:** `supercluster` (with `@types/geojson` for its types). It is published only as an ES module, which Jest does not transform from `node_modules`: `package.json` maps it to its UMD file (`moduleNameMapper`). Metro (the app) uses the normal one.

## 5. Preview and filters (#173)

**Preview.** Tapping a marker opens a panel at the bottom of the map (`MapPreview`):

- **One activity:** its card (`MapPreviewCard`) with the image of its category, the name, the type and category ("Event · Music"), the dates (temporary activities and events) and the price.
- **A place** (several activities at the same address): the title "N activities at this address" and one card per activity. A long list scrolls inside the panel (half of the screen at most), so the map stays visible.
- **Tapping a card** opens the detail of the activity (`/activities/[id]`, the same screen as the home, with the enrolment request). The screen (`map.tsx`) decides the navigation; the feature only calls `onOpen(id)`.
- **Closing:** the ✕ of the panel, or tapping the map outside a marker. iOS also tells the map when a marker is tapped (`action: "marker-press"`), and then the panel stays.
- **Clusters** do not open a preview: they zoom in (section 4).
- The native callouts (the title over the pin) are not used anymore.
- Changing the filters closes the preview: its activity may not match them.

**Filters.** Above the map there is the same **Filters** bar as in the home (`FilterBar`: button, chips and "Clear all") and the same panel (`FilterPanel`). There is no search text nor the category row, so the map keeps its space.

- `activities_in_bbox` receives the filters with the same arguments as the search (`toSearchFilterArgs` in `lib/searchFilters.ts`), validated in the app first. They are part of the query key, so changing them loads the markers again.
- **Own filters:** filtering on the map does not change the home, and the other way round.
- **Profile age:** like in the home, the age of the profile being explored becomes the age filter, and the customer can remove its chip (`useProfileSearchFilters`, shared with `CatalogSearch`).
- The bar, the panel and their logic were in `features/catalog`. Features do not import from other features, so they were moved to `components/filters/` and `lib/` (`git mv`, no change in the home).

## 6. Markers per type (#174)

Activities and events can be told apart on the map, also when they are grouped:

| Colour | Means | Single marker |
|---|---|---|
| Teal (`colors.primary`, the brand) | Only activities (`whole_year` and `temporary`) | Circle with a group of people |
| Orange (`#d9731f`) | Only events | Circle with a calendar |
| Purple (`#7048c4`) | Activities and events together | — (only clusters and places) |

- **Every marker has the colour of what it has inside:** single markers, places (the same address) and clusters. A cluster far away already says if there are events in that zone.
- **Single markers are a circle with an icon**, not the native pin: the icon tells them apart without seeing the colours (colour blindness), and Android only takes a hue for the native pin, not an exact colour.
- **Legend** in the bottom left corner (`MapLegend`), above the attribution line. The preview covers it while it is open.
- **Accessibility:** each marker has a name: "Event: Christmas concert", "12 activities, activities and events".
- `CircleMarker` is the base of every marker (circle, colour, white border, centred). The colours live in `markerColors.ts`, so the legend does not load the native map module. `MAP_MIXES` and `MAP_MIX_LABEL_KEYS` (`types.ts`) are the value list of the three kinds and their translation keys.
- The key of a circle includes its number and its mix: when either changes, it is drawn again (Android, see `tracksViewChanges` in section 4).

### Language

Every text of the map (legend, banners, preview, accessibility names of the markers and errors) comes from the translation catalogs (`lib/i18n/locales`, keys starting with `map`, plus `closePreview` and `loadingActivities`), so it follows the language of the interface (#163). Only the "© OpenStreetMap contributors" line stays in English, as the licence of the data writes it.

## 7. Files

| File | Content |
|---|---|
| `supabase/migrations/…_activities_in_bbox.sql` | The function. |
| `supabase/tests/map_bbox.sql` | SQL tests: inside and outside the area, the edge, finished activities, drafts, providers without approval, addresses without location, the limit, the filters and the errors. |
| `mobile/src/lib/database.types.ts` | Regenerated types. |
| `mobile/src/features/map/api/mapApi.ts` | Calls `activities_in_bbox` and translates its errors. |
| `mobile/src/features/map/region.ts` | Start region and the corners of a region (rounded and inside the world). |
| `mobile/src/features/map/clusters.ts` | Places, Supercluster index, zoom of a region and what the map draws. |
| `mobile/src/features/map/hooks/` | `useStartRegion` (location of the phone) and `useActivitiesInArea` (markers of the area). |
| `mobile/src/features/map/components/` | `MapTab` (filters and map), `ActivitiesMap` (map, tiles, markers, clusters, banners, preview), `CircleMarker` (base of the markers), `ActivityMarker` (one activity), `CountMarker` (circle with the number), `MapLegend`, `MapPreview` and `MapPreviewCard` (preview), `MapAttribution` (OSM and HOT). |
| `mobile/src/features/map/markerColors.ts` | The colour of each kind of point. |
| `mobile/src/components/filters/`, `mobile/src/lib/searchFilters.ts`, `mobile/src/lib/useProfileSearchFilters.ts` | Filters shared with the search of the home. |

Run the SQL tests on the local database:

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/map_bbox.sql
```

Every line must start with `ok`.

The app tests (`npx jest src/features/map`) mock `react-native-maps`, which cannot run in Jest.
