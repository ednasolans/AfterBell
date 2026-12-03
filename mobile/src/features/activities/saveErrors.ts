import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// Messages returned by the activity API and database.
const KNOWN_ERROR_KEYS = new Map<string, TranslationKey>([
  [
    "Whole-year activities cannot have dates",
    "wholeYearActivitiesCannotHaveDates",
  ],
  [
    "Temporary activities require a start date and an end date",
    "temporaryActivitiesRequireAStartDateAnd",
  ],
  [
    "The end date cannot be before the start date",
    "theEndDateCannotBeBeforeThe",
  ],
  ["The start date cannot be in the past", "theStartDateCannotBeInThe"],
  [
    "A complete technical sheet is required to publish",
    "aCompleteTechnicalSheetIsRequiredTo",
  ],
  [
    "A complete structured address is required to publish",
    "aCompleteStructuredAddressIsRequiredTo",
  ],
  [
    "Temporary activities require valid start and end dates",
    "temporaryActivitiesRequireValidStartAndEnd",
  ],
  [
    "Language or tutor activities require language and level",
    "languageOrTutorActivitiesRequireLanguageAnd",
  ],
  [
    "Add at least one language and level to a published language activity",
    "addAtLeastOneLanguageAndLevel",
  ],
  [
    "The activity does not exist or you cannot edit it",
    "activityEditForbidden",
  ],
  [
    "The activity does not exist or you cannot change it",
    "activityChangeForbidden",
  ],
]);

export function toSaveErrorMessage(
  error: Error | null,
  genericMessage = tr("activitySaveFailed"),
): string | null {
  if (!error) return null;

  const accepted = /^There are already (\d+) accepted participants$/.exec(
    error.message,
  );
  if (accepted)
    return tr("alreadyAcceptedParticipants", { count: Number(accepted[1]) });

  const key = KNOWN_ERROR_KEYS.get(error.message);
  return key ? tr(key) : genericMessage;
}
