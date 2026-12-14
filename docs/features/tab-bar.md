# Bottom tab bar (#215)

Every customer reaches the main areas of the app from a bottom tab bar: **Home, Map, Chat, Marketplace and Profile**. It is part of C12 (Interface improvements).

## 1. What was built

- **Five tabs** with the JS tabs of Expo Router (`expo-router/js-tabs`). The active tab has a filled icon, the others an outline icon. Colours come only from `theme/colors.ts`, so the dark mode (#216) will change them with the rest of the theme.
- **Home** keeps its own header with the active family profile. The other tabs use the standard header, whose title is the logo and name of the app (`BrandTitle`, shared with the home) instead of the name of the screen, with the profile selector on the right.
- **Map, Chat and Marketplace** are placeholders (`ComingSoonView`): a title and *Coming soon*.
- **Profile** shows a selector with *Favourites* and *My requests* and, below, the content of the chosen one. Family profiles, language, appearance, notifications and *Log out* are in **Settings**, opened with the cog of the Profile header. See [profile.md](profile.md) (#219).
- The bar that was drawn by hand at the bottom of the home (Home, Family, Requests, Favourites, Log out) was removed. Everything it opened is now reached from **Profile** or from its **Settings**.

## 2. Decisions

- **The bar is only visible on the five tab screens.** The detail screens (`activities/[id]`, `recommendations`, `settings`, `family-profiles`, `family-profile-form`, `family-location`) stay in the stack of `(customer)` and open **over** the tabs, with a back arrow and without the bar. Giving every tab its own stack would force the shared screens (the activity detail is opened from Home and from Profile) to be duplicated or moved.
- **The URL of Home is still `/customer-home`.** Route groups in parentheses are not part of the URL, so `authRouting.ts`, the login and their tests did not change.
- **"Explore" buttons go to Home.** *Favourites* and *My requests* live in Profile, so `router.back()` does not lead to Home. Their empty states use `router.navigate("/customer-home")`.
- **JS tabs, not native tabs.** They are stable and easy to test with Jest; native tabs are still `unstable-native-tabs` in part.
- **The bar has an explicit height** (54 plus the bottom inset of the device). The default one (49) is too short for the icon and the label, and the bottom of the letters (g, p, y) was cut; a taller one (64) left the content stuck to the top, because the items start from the top. A custom height replaces the inset the library adds, so the layout adds it back with `useSafeAreaInsets`.
- **No new dependencies.**

## 3. Files

| File | What it does |
|---|---|
| `app/(customer)/_layout.tsx` | Stack of the customer area: the `(tabs)` group first, then the detail screens |
| `app/(customer)/(tabs)/_layout.tsx` | The tab bar: order, titles, icons and colours |
| `app/(customer)/(tabs)/customer-home.tsx` | Home (moved here with `git mv`, without the hand-drawn bar) |
| `app/(customer)/(tabs)/map.tsx`, `chat.tsx`, `marketplace.tsx` | Placeholders |
| `app/(customer)/(tabs)/profile.tsx` | Connects the profile tabs to the navigation (see [profile.md](profile.md)) |
| `components/BrandTitle.tsx` | Logo and *AfterBell*, used by the home and by the header of the other tabs |
| `components/ComingSoonView.tsx` | Title and *Coming soon*, shared by the placeholders |
| `features/profile/components/SettingsMenu.tsx` | *Family profiles* row, the settings it receives and the log out button |

Tests: `BrandTitle.test.tsx`, `ComingSoonView.test.tsx` and `SettingsMenu.test.tsx`. Routes in `src/app/` are not covered by tests (they are excluded from coverage).

## 4. How to test

1. Log in as a customer: Home opens with the five tabs and **Home** is active.
2. Open **Map**, **Chat** and **Marketplace**: each shows its title and *Coming soon*, with the profile selector in the header.
3. Open **Profile**, then the cog and *Family profiles*: each opens without the bar and with a back arrow.
4. In the *Favourites* or *My requests* tab with no data, press the explore button: it goes to Home.
5. From Home open an activity: the detail has no bar and going back returns to Home.
6. *Log out* in Settings returns to the login.
7. Log in as a provider: the customer tabs are not available.
