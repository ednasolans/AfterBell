export const PROFILE_TABS = ["favourites", "requests", "enrolments"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

// The tab comes from the route (?tab=enrolments); anything else opens Favourites
export function toProfileTab(value: string | string[] | undefined): ProfileTab {
  return PROFILE_TABS.find((tab) => tab === value) ?? "favourites";
}
