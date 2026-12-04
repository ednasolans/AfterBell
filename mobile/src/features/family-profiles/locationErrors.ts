import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// Messages returned by set_family_location.
const KNOWN_ERROR_KEYS = new Map<string, TranslationKey>([
  ["Enter your city or town", "enterYourCityOrTown"],
  ["The city name is too long", "theCityNameIsTooLong"],
  ["The location is not valid", "theLocationIsNotValid"],
  [
    "Only family accounts can save a location",
    "onlyFamilyAccountsCanSaveALocation",
  ],
]);

export const TOWN_NOT_FOUND = "townNotFound";
export const NO_CURRENT_LOCATION = "currentLocationUnavailable";

export function toLocationErrorMessage(error: Error | null): string | null {
  if (!error) return null;

  const key = KNOWN_ERROR_KEYS.get(error.message);
  return key ? tr(key) : tr("townSaveFailed");
}
