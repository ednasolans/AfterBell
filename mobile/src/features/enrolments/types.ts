import { type TranslationKey } from "@/lib/i18n/i18n";
import { type PricePeriod } from "@/lib/price";
// Same values as the CHECK of enrolment_requests.status
export const ENROLMENT_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "cancelled",
] as const;
export type EnrolmentStatus = (typeof ENROLMENT_STATUSES)[number];

export const ENROLMENT_STATUS_LABEL_KEYS: Record<
  EnrolmentStatus,
  TranslationKey
> = {
  pending: "pending",
  accepted: "accepted",
  rejected: "rejected",
  cancelled: "cancelled",
};

// An accepted request is an enrolment. Its state, shown with a colour in the
// Enrolments tab of the profile:
//   pending_payment  accepted, not paid yet
//   active           paid (or free) and the activity has not ended
//   expired          the end date of the activity has passed
export const ENROLMENT_STATES = [
  "pending_payment",
  "active",
  "expired",
] as const;
export type EnrolmentState = (typeof ENROLMENT_STATES)[number];

export const ENROLMENT_STATE_LABEL_KEYS: Record<
  EnrolmentState,
  TranslationKey
> = {
  pending_payment: "pendingPayment",
  active: "activeEnrolment",
  expired: "expiredEnrolment",
};

// A request of the logged-in family, as the app uses it
export interface EnrolmentRequest {
  id: string;
  activityId: string;
  activityTitle: string;
  // Without a photo, the card shows the image of the category (#259)
  activityCategory: string;
  activityPhotoPath: string | null;
  // False when the activity has been unpublished or has finished
  activityAvailable: boolean;
  // One period of this price is paid; 0 when the activity is free
  activityPrice: number;
  activityPricePeriod: PricePeriod;
  // "YYYY-MM-DD"; null for whole-year activities
  activityStartDate: string | null;
  activityEndDate: string | null;
  familyProfileId: string;
  familyProfileName: string;
  message: string | null;
  status: EnrolmentStatus;
  createdAt: string;
  // When the Stripe webhook confirmed the payment; null when it is not paid
  paidAt: string | null;
}

// A family profile that can attend an activity
export interface EnrolmentProfile {
  id: string;
  firstName: string;
}

// What the family fills in to ask for a place
export interface EnrolmentRequestForm {
  profileIds: string[];
  message: string;
}

export const EMPTY_ENROLMENT_REQUEST_FORM: EnrolmentRequestForm = {
  profileIds: [],
  message: "",
};

// A request received by the logged-in provider. Only what the provider needs:
// the first name and age of the profile, and the email of the family.
export interface ReceivedEnrolmentRequest {
  id: string;
  activityId: string;
  activityTitle: string;
  activityCategory: string;
  activityPhotoPath: string | null;
  familyProfileName: string;
  // Calculated from the date of birth, which every profile has
  familyProfileAge: number;
  customerEmail: string;
  message: string | null;
  status: EnrolmentStatus;
  createdAt: string;
  // When the Stripe webhook confirmed the payment; null when it is not paid
  paidAt: string | null;
}

// The places of one activity of the provider
export interface ActivityPlaces {
  activityId: string;
  activityTitle: string;
  // Null when the activity has no limit
  maxParticipants: number | null;
  takenPlaces: number;
  availablePlaces: number | null;
}

// Null shows every activity or every status
export interface ReceivedRequestFilters {
  activityId: string | null;
  status: EnrolmentStatus | null;
}

export type EnrolmentAnswer = "accept" | "reject";
