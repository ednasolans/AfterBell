import { tr } from "@/lib/i18n/i18n";
import { toIsoDate } from "@/lib/dates";
import { formatAmount } from "@/lib/price";
import { isBlank } from "@/lib/validation";

import { EMPTY_ACTIVITY_FORM, type ActivityForm } from "./types";

export type ActivityErrors = Partial<Record<keyof ActivityForm, string>>;

export const TITLE_MAX_LENGTH = 120;
export const DESCRIPTION_MAX_LENGTH = 1000;

function validateDetails(form: ActivityForm, errors: ActivityErrors): void {
  if (isBlank(form.title)) {
    errors.title = tr("enterTheTitleOfTheActivity");
  } else if (form.title.trim().length > TITLE_MAX_LENGTH) {
    errors.title = tr("activityTitleMaxLength", { max: TITLE_MAX_LENGTH });
  }
  if (form.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = tr("activityDescriptionMaxLength", {
      max: DESCRIPTION_MAX_LENGTH,
    });
  }
  if (form.category === null) {
    errors.category = tr("chooseACategory");
  }
}

function validateLanguages(
  form: ActivityForm,
  isPublished: boolean,
  errors: ActivityErrors,
): void {
  if (form.category !== "language") return;

  if (isPublished && form.languages.length === 0) {
    errors.languages = tr("languageAndLevelRequired");
    return;
  }

  const pairs = new Set<string>();
  for (const pair of form.languages) {
    const language = pair.language.trim();
    const level = pair.level.trim();
    if (!language || !level) {
      errors.languages = tr("enterALanguageAndLevelForEach");
      return;
    }
    const key = JSON.stringify([language, level]);
    if (pairs.has(key)) {
      errors.languages = tr("enterEachLanguageAndLevelCombinationOnce");
      return;
    }
    pairs.add(key);
  }
}

function validateAudience(form: ActivityForm, errors: ActivityErrors): void {
  if (form.targetAgeRanges.length === 0) {
    errors.targetAgeRanges = tr("chooseAtLeastOneAgeRange");
  }
}

function validatePlace(form: ActivityForm, errors: ActivityErrors): void {
  if (form.addressId === null) {
    errors.addressId = tr("chooseWhereTheActivityTakesPlace");
  }
}

function validateSchedule(form: ActivityForm, errors: ActivityErrors): void {
  if (form.type === "whole_year" && form.schedule.length === 0) {
    errors.schedule = tr("addAtLeastOneTimeSlot");
  }
}

// Same rules as the validate_activity_dates trigger. A past start date is only
// wrong when it is being set: an activity that has already started can still
// be edited. ISO dates can be compared as text.
function validateDates(
  form: ActivityForm,
  original: ActivityForm,
  today: string,
  errors: ActivityErrors,
): void {
  if (form.type === "whole_year") {
    return;
  }
  const { startDate, endDate } = form;
  if (startDate === null) {
    errors.startDate = tr("chooseTheStartDate");
  }
  if (endDate === null) {
    errors.endDate = tr("chooseTheEndDate");
  }
  if (startDate !== null && endDate !== null && endDate < startDate) {
    errors.endDate = tr("theEndDateCannotBeBeforeThe");
  }
  const isSettingStart =
    startDate !== original.startDate || form.type !== original.type;
  if (startDate !== null && startDate < today && isSettingStart) {
    errors.startDate = tr("theStartDateCannotBeInThe");
  }
}

// Stripe does not accept less than 0.50 €: an activity is free or costs at
// least that, so every price can be paid in the app (#177)
const MIN_PAID_PRICE = 0.5;

function validatePrice(form: ActivityForm, errors: ActivityErrors): void {
  if (form.price === null) {
    errors.price = tr("enterThePrice");
  } else if (form.price !== 0 && form.price < MIN_PAID_PRICE) {
    errors.price = tr("thePriceMustBeFreeOrAtLeast", {
      min: formatAmount(MIN_PAID_PRICE),
    });
  }
  if (form.pricePeriod === null) {
    errors.pricePeriod = tr("chooseAPricePeriod");
  }
}

function validateParticipants(
  form: ActivityForm,
  errors: ActivityErrors,
): void {
  if (form.unlimitedParticipants) {
    return;
  }
  if (
    form.maxParticipants === null ||
    !Number.isInteger(form.maxParticipants) ||
    form.maxParticipants < 1 ||
    form.maxParticipants > 1000
  ) {
    errors.maxParticipants = tr("enterBetween1And1000Participants");
  }
}

// `original` holds the saved values when editing, and is empty when creating
export function validateActivity(
  form: ActivityForm,
  original: ActivityForm = EMPTY_ACTIVITY_FORM,
  today: string = toIsoDate(new Date()),
  isPublished = false,
): ActivityErrors {
  const errors: ActivityErrors = {};
  validateDetails(form, errors);
  if (form.type === "event" && form.eventType === null) {
    errors.eventType = tr("chooseAnEventType");
  }
  validateLanguages(form, isPublished, errors);
  validateAudience(form, errors);
  validatePlace(form, errors);
  validateSchedule(form, errors);
  validateDates(form, original, today, errors);
  validatePrice(form, errors);
  validateParticipants(form, errors);
  return errors;
}
