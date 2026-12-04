import { tr } from "@/lib/i18n/i18n";
import { ACTIVITY_CATEGORIES } from "@/lib/activityCategories";
import { toIsoDate } from "@/lib/dates";
import type { FamilyProfileFormValues } from "./types";

export type FamilyProfileErrors = {
  firstName?: string;
  dateOfBirth?: string;
  interests?: string;
};

// Same limit as the database (family_dob_reasonable)
export const EARLIEST_DATE_OF_BIRTH = "1900-01-01";

// The database also rejects a date in the future (family_date_of_birth_valid).
// ISO dates compare as text.
function validateDateOfBirth(
  dateOfBirth: string | null,
  today: Date,
): string | undefined {
  if (dateOfBirth === null) {
    return tr("enterTheDateOfBirth");
  }
  if (dateOfBirth > toIsoDate(today)) {
    return tr("futureDateOfBirth");
  }
  if (dateOfBirth < EARLIEST_DATE_OF_BIRTH) {
    return tr("enterADateOfBirthFrom1900");
  }
  return undefined;
}

export function validateFamilyProfile(
  values: FamilyProfileFormValues,
  today: Date = new Date(),
): FamilyProfileErrors {
  const errors: FamilyProfileErrors = {};
  const firstName = values.firstName.trim();

  if (!firstName) {
    errors.firstName = tr("firstNameIsRequired");
  } else if (firstName.length > 50) {
    errors.firstName = tr("firstNameMustBe50CharactersOr");
  }

  const dateOfBirthError = validateDateOfBirth(values.dateOfBirth, today);
  if (dateOfBirthError) {
    errors.dateOfBirth = dateOfBirthError;
  }

  if (
    values.interests.some((interest) => !ACTIVITY_CATEGORIES.includes(interest))
  ) {
    errors.interests = tr("selectValidInterests");
  }

  return errors;
}

export function hasFamilyProfileErrors(errors: FamilyProfileErrors): boolean {
  return Object.values(errors).some(Boolean);
}

// Same limit as family_groups.city
export const CITY_MAX_LENGTH = 100;

// The town of the family, measured without surrounding spaces, as it is saved
export function validateFamilyCity(city: string): string | null {
  const trimmed = city.trim();
  if (!trimmed) {
    return tr("enterYourCityOrTown");
  }
  if (trimmed.length > CITY_MAX_LENGTH) {
    return tr("cityNameMaxLength", { max: CITY_MAX_LENGTH });
  }
  return null;
}
