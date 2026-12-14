export const PROFILE_TABS = ["favourites", "requests"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

// The tab comes from the route (?tab=requests); anything else opens Favourites
export function toProfileTab(value: string | string[] | undefined): ProfileTab {
  return value === "requests" ? "requests" : "favourites";
}
