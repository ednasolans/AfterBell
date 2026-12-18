import { type Database } from "@/lib/database.types";

import { type EnrolmentStatus, type ReceivedEnrolmentRequest } from "../types";

export type ReceivedEnrolmentRequestRow =
  Database["public"]["Functions"]["provider_enrolment_requests"]["Returns"][number];

// The generated types say every column of a function is set, but the message
// the payment and the photo can be null
export function toReceivedEnrolmentRequest(
  row: ReceivedEnrolmentRequestRow,
): ReceivedEnrolmentRequest {
  return {
    id: row.id,
    activityId: row.activity_id,
    activityTitle: row.activity_title,
    activityCategory: row.activity_category,
    activityPhotoPath: (row.activity_photo_path as string | null) ?? null,
    familyProfileName: row.family_profile_name,
    familyProfileAge: row.family_profile_age,
    customerEmail: row.customer_email,
    message: (row.message as string | null) ?? null,
    // The CHECK constraint guarantees that status is one of ENROLMENT_STATUSES
    status: row.status as EnrolmentStatus,
    createdAt: row.created_at,
    paidAt: (row.paid_at as string | null) ?? null,
  };
}
