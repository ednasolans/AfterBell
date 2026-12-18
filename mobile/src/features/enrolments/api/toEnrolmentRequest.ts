import { type Database } from "@/lib/database.types";
import { type PricePeriod } from "@/lib/price";

import { type EnrolmentRequest, type EnrolmentStatus } from "../types";

export type EnrolmentRequestRow =
  Database["public"]["Functions"]["my_enrolment_requests"]["Returns"][number];

export function toEnrolmentRequest(row: EnrolmentRequestRow): EnrolmentRequest {
  return {
    id: row.id,
    activityId: row.activity_id,
    activityTitle: row.activity_title,
    activityCategory: row.activity_category,
    // The generated types say string, but it is null without a photo
    activityPhotoPath: (row.activity_photo_path as string | null) ?? null,
    activityAvailable: row.activity_available,
    activityPrice: row.activity_price,
    // The CHECK constraint of activities guarantees a valid period
    activityPricePeriod: row.activity_price_period as PricePeriod,
    // The generated types say string, but they are null for whole-year activities
    activityStartDate: (row.activity_start_date as string | null) ?? null,
    activityEndDate: (row.activity_end_date as string | null) ?? null,
    familyProfileId: row.family_profile_id,
    familyProfileName: row.family_profile_name,
    message: row.message,
    // The CHECK constraint guarantees that status is one of ENROLMENT_STATUSES
    status: row.status as EnrolmentStatus,
    createdAt: row.created_at,
    // The generated types say string, but it is null when not paid
    paidAt: (row.paid_at as string | null) ?? null,
  };
}
