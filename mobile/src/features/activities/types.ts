import { type EventType } from "@/lib/eventTypes";
import { type TranslationKey } from "@/lib/i18n/i18n";
import { type Activity, type LanguagePair } from "@/lib/activity";
import { type AgeRange } from "@/lib/ages";
import { type PricePeriod } from "@/lib/price";
import { type ItemPhoto } from "@/lib/photos";
import { type TimeSlot } from "@/lib/schedule";

import { ACTIVITY_TYPES, type ActivityType } from "@/lib/activityTypes";

export {
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_LABEL_KEYS,
  type ActivityType,
} from "@/lib/activityTypes";

export const SELECTABLE_ACTIVITY_TYPES = ACTIVITY_TYPES;

export type ActivityLanguageField = LanguagePair & { id: number };

// What the user fills in: null means "not chosen yet"
export interface ActivityForm {
  title: string;
  description: string;
  category: string | null;
  isTutor: boolean;
  languages: LanguagePair[];
  type: ActivityType;
  eventType: EventType | null;
  // ISO dates (YYYY-MM-DD)
  startDate: string | null;
  endDate: string | null;
  targetAgeRanges: AgeRange[];
  schedule: TimeSlot[];
  price: number | null;
  pricePeriod: PricePeriod | null;
  maxParticipants: number | null;
  // Chosen on purpose: then there is no maximum
  unlimitedParticipants: boolean;
  // One of the addresses of the provider, entered in its technical sheet
  addressId: string | null;
  // At most one: the photo families see, or the image of the category (#258)
  photos: ItemPhoto[];
}

export const EMPTY_ACTIVITY_FORM: ActivityForm = {
  title: "",
  description: "",
  category: null,
  isTutor: false,
  languages: [],
  type: "whole_year",
  eventType: null,
  startDate: null,
  endDate: null,
  targetAgeRanges: [],
  schedule: [],
  price: null,
  pricePeriod: null,
  maxParticipants: null,
  unlimitedParticipants: false,
  addressId: null,
  photos: [],
};

export const MAX_ACTIVITY_PHOTOS = 1;

// A saved activity, as the app uses it after reading it from the database
export type { Activity };

// Codes returned by the database function activity_publication_issues (#87):
// one per requirement that is still missing to publish an activity
export const PUBLICATION_ISSUES = [
  "technical_sheet",
  "address",
  "dates",
  "language",
] as const;
export type PublicationIssue = (typeof PUBLICATION_ISSUES)[number];

// What the provider must do to fix each issue
export const PUBLICATION_ISSUE_LABEL_KEYS: Record<
  PublicationIssue,
  TranslationKey
> = {
  technical_sheet: "completeYourTechnicalSheetWithAName",
  address: "useAnAddressWithStreetNumberPostal",
  dates: "addAStartDateAndAnEnd",
  language: "languageAndLevelRequired",
};
