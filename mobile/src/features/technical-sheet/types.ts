import { type TranslationKey } from "@/lib/i18n/i18n";
import { type ActivityCategory } from "@/lib/activityCategories";
import { EMPTY_ADDRESS_FORM, type AddressForm } from "@/lib/addresses";

export const PROVIDER_TYPES = [
  "sports_club",
  "music_school",
  "language_school",
  "art_school",
  "tutoring_academy",
  "private_tutor",
] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number];

export const FACILITIES = [
  "parking",
  "changing_rooms",
  "showers",
  "lockers",
  "waiting_area",
  "cafeteria",
  "wifi",
  "air_conditioning",
  "outdoor_space",
  "wheelchair_access",
  "outdoor_field",
  "indoor_court",
] as const;

export type Facility = (typeof FACILITIES)[number];

export const FACILITY_LABEL_KEYS: Record<Facility, TranslationKey> = {
  parking: "parking",
  changing_rooms: "changingRooms",
  showers: "showers",
  lockers: "lockers",
  waiting_area: "waitingAreaForFamilies",
  cafeteria: "cafeteria",
  wifi: "wiFi",
  air_conditioning: "airConditioning",
  outdoor_space: "outdoorSpace",
  wheelchair_access: "wheelchairAccess",
  outdoor_field: "outdoorField",
  indoor_court: "indoorCourt",
};

export interface TechnicalSheetForm {
  name: string;
  providerType: ProviderType | null;
  description: string;
  // Every place where the provider offers activities. The first one is the
  // main address of the sheet. There is always at least one.
  addresses: AddressForm[];
  phoneNumber: string;
  email: string;
  website: string;
  activityTypes: ActivityCategory[];
  facilities: Facility[];
}

export const EMPTY_TECHNICAL_SHEET_FORM: TechnicalSheetForm = {
  name: "",
  providerType: null,
  description: "",
  addresses: [EMPTY_ADDRESS_FORM],
  phoneNumber: "",
  email: "",
  website: "",
  activityTypes: [],
  facilities: [],
};

export const PROVIDER_TYPE_LABEL_KEYS: Record<ProviderType, TranslationKey> = {
  sports_club: "sportsClub",
  music_school: "musicSchool",
  language_school: "languageSchool",
  art_school: "artSchool",
  tutoring_academy: "tutoringAcademy",
  private_tutor: "privateTutor",
};
