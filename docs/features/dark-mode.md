# Dark mode

Issue #216 (C12.2) adds a dark theme. By default the app follows the phone (light or dark). In **Profile → Settings → Appearance** (customers) or on the home screen (providers) the user can choose **Same as the phone**, **Light** or **Dark**. The choice is saved on the phone with AsyncStorage (`afterbell.theme-preference`): it is a display preference of that device, not of the account.

## How it works

- `mobile/src/theme/palettes.ts`: `lightColors` (the colours the app already had, in `colors.ts`) and `darkColors`, with the same roles (`background`, `surface`, `text`, `primary`, `danger`, `warning`, `success`...). A test checks both palettes have the same keys.
- `mobile/src/theme/ThemeProvider.tsx`: wraps the whole app in `src/app/_layout.tsx`. `useTheme()` returns `colors`, `scheme` (`light` or `dark`), `preference` and `setPreference`. Outside the provider (e.g. a component test) it returns the light theme.
- `mobile/src/theme/useThemedStyles.ts`: `useThemedStyles(createStyles)` builds the styles with the current palette and keeps them while the theme does not change.
- `mobile/src/theme/header.ts`: `useStackHeaderOptions()` paints headers and screen backgrounds. `ThemedStatusBar` switches the status bar icons.
- `mobile/src/features/profile/components/ThemeSelector.tsx`: the three options, with texts in ca, es and en.

Every screen and shared component builds its styles with `useThemedStyles`. The rules for new code are in `mobile/AGENTS.md` ("Colours and dark mode").

## Decisions

- The choice is saved on the phone and not in Supabase: no migration, it works before signing in, and each phone can have its own.
- The light palette keeps the existing colours, so light mode looks the same as before. The only visible change is that the blue of `ErrorView`, `AddressesEditor` and `AddressSelect` became the brand green.
- The map, its markers and the category colours stay as they were: the OpenStreetMap tiles are light in both modes.
- Jest uses the AsyncStorage mock for every test (`jest.setup.ts`), because every themed component imports the provider.

## How to test

1. `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.
2. In the app: Profile → Settings → Appearance, try the three options. Close and reopen the app: the choice is kept.
3. With "Same as the phone", switch the phone to dark mode: the app follows it.
4. In dark mode, go through the customer and provider screens and check that there are no white backgrounds or unreadable texts, and that the status bar can be read.

## Customer and provider areas (#263)

The two areas look different, in light and dark mode. Of the two options of
the teacher's feedback, **option B** was chosen (an accent colour for each
role), without adding a screen between login and the area: the account type
already decides the area, and a new screen would only add a tap.

- **Accent per area:** the customer area keeps the teal of the brand. The
  provider area is **violet**: `ProviderAreaTheme` wraps the `(provider)`
  layout and replaces `primary`, `primaryDark` and `primarySoft` with
  `PROVIDER_ACCENTS[scheme]` (`areaColors` in `theme/palettes.ts`). Every
  button, link, selected chip and soft background below it changes, without
  touching the screens. `useTheme()` also says the `area`.
- **"Provider area"** on the right of every provider header
  (`components/ProviderAreaBadge.tsx`), with a briefcase icon.
- **Contrast:** `palettes.test.ts` computes the WCAG ratios of the violet
  accent in both modes: white text on `primary` and `primaryDark` on the
  background and on `primarySoft` are at least 4.5:1.
- `DraftPreview` (AI profile) and `PaidBadge` imported the light colours
  directly; they now use themed styles, so they follow dark mode and the area.

| Role | Light | Dark |
|---|---|---|
| `primary` | `#7c3aed` | `#7c3aed` |
| `primaryDark` | `#5b21b6` | `#c4b5fd` |
| `primarySoft` | `#ede9fe` | `#2e1f4d` |

## Pending

- White text on the customer teal (`#0d9b8e`) is 3.4:1, below WCAG AA (4.5:1)
  for normal text. It was already like this; changing the brand colour is a
  team decision.
- Other customer components still import the light `colors` directly
  (reviews, chat, recommendations, `EnrolmentPayment`…).
- Not tried on a phone yet.
- Native pickers and alerts follow the phone's mode, not the choice in the app.
- Event texts added in #220/#221 are not in the translation files yet.
