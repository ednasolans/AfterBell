# Profile tabs and settings (#219)

Issue #219 (C12.5) changes the **Profile** tab of the customer area. It now shows the favourites and the enrolment requests as two tabs, and the account options moved to a **Settings** screen.

## 1. What was built

- **Profile** has a selector on top, *Favourites* | *My requests*, with the same look as the *Activities* | *Events* selector of the home. Below it is the list of the chosen tab: `FavouritesList` or `MyEnrolmentRequestsList`, unchanged.
- **The tab changes only by tapping the selector.** The content slides sideways (250 ms). Swiping with the finger does not change the tab.
- **Both lists are mounted at the same time** so the slide shows the content on both sides. This means both queries (favourites and requests) load when Profile opens. The tab that is not shown is hidden from screen readers.
- **The tab is part of the route:** `/profile?tab=requests` opens *My requests*; anything else opens *Favourites* (`toProfileTab`). *See my requests*, in the detail of an activity after sending a request, navigates there.
- **Settings:** the cog at the top right of the Profile header, next to the active family profile selector, opens `/settings`. It has *Family profiles*, language, appearance, notifications and *Log out*, the same components that Profile had before.
- **Removed routes:** `/favourites` and `/my-requests`. Their screens were only the lists that are now tabs.
- The tabs are only in the customer's own Profile. There are no profiles of other users in the app and providers have their own home, so there is no `isOwnProfile` switch.

### Enrolments tab (#257)

- The selector has three tabs: *Favourites* | *Requests* | *Enrolments*. The second one is now called *Requests* (it was *My requests*) so the three labels fit.
- `/profile?tab=enrolments` opens *Enrolments* (`toProfileTab` accepts every name of `PROFILE_TABS`).
- *Requests* and *Enrolments* are the same `MyEnrolmentRequestsList` with `section="requests"` or `section="enrolments"`: a request moves to *Enrolments* when the provider accepts it. The colours of each enrolment are explained in [enrolments.md](enrolments.md).

## 2. Decisions

- **`SegmentedControl` is shared** (`components/SegmentedControl.tsx`). The selector was inline in `CatalogSearch`; it is now used by the catalogue and by the profile, with the same roles (`radiogroup` and `radio`) and the same texts, so the catalogue tests did not change.
- **No gestures and no new libraries.** The slide is an `Animated` translation of a two-panel row. A swipeable pager would need `react-native-pager-view`, a native library that forces a new development build.
- **The header is composed in the tabs layout** (`(tabs)/_layout.tsx`), because the `profile` feature cannot import `ActiveProfileSelector` from `family-profiles`.
- **The animated value is created with `useState`**, not `useRef`: the lint rule `react-hooks/refs` forbids reading `ref.current` while rendering. The value starts at the chosen tab, so opening Profile with `?tab=requests` does not slide.

## 3. Files

| File | What it does |
|---|---|
| `app/(customer)/(tabs)/profile.tsx` | Reads `tab`, connects both lists to the navigation |
| `app/(customer)/settings.tsx` | The Settings screen |
| `app/(customer)/(tabs)/_layout.tsx` | Header of Profile: active profile and cog |
| `app/(customer)/activities/[id]/index.tsx` | *See my requests* opens `/profile?tab=requests` |
| `components/SegmentedControl.tsx` | The selector, shared with `CatalogSearch` |
| `features/profile/profileTabs.ts` | The tab names and `toProfileTab` |
| `features/profile/components/ProfileTabs.tsx` | Selector and sliding panels |
| `features/profile/components/SettingsMenu.tsx` | Family profiles row, the settings it receives and log out |
| `features/profile/components/SettingsButton.tsx` | The cog |

Texts (ca, es, en): `settings` and `profileSections` (name of the selector for screen readers).

Tests: `SegmentedControl.test.tsx`, `profileTabs.test.ts`, `ProfileTabs.test.tsx`, `SettingsMenu.test.tsx`, `SettingsButton.test.tsx`. Routes in `src/app/` are excluded from coverage.

## 4. How to test

1. `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.
2. Open **Profile**: *Favourites* is selected and shows the favourites of the active family profile.
3. Tap *My requests*: the content slides to the left to the requests. Tap *Favourites*: it slides back. Swiping does not change the tab.
4. Pull to refresh in both lists. Open a favourite. In *My requests*, check *Pay*, *Cancel request*, the chat and the review buttons.
5. Change the active profile in the header: the favourites change.
6. Tap the cog: Settings opens with *Family profiles*, language, appearance, notifications and *Log out*, and they work as before.
7. Open an activity where a request was sent and tap *See my requests*: Profile opens with *My requests* selected.
8. Check light and dark mode. Providers do not see any of this.
9. Send a request and accept it as the provider: it leaves *Requests* and appears in *Enrolments* in amber (*Pending payment*). Pay it: it turns green (*Active*). An enrolment of an activity whose end date has passed is grey (*Expired*).
