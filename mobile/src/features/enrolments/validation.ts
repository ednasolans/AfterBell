import { tr } from "@/lib/i18n/i18n";
import { type EnrolmentRequestForm } from "./types";

export type EnrolmentRequestErrors = Partial<
  Record<keyof EnrolmentRequestForm, string>
>;

// Same limit as the CHECK of enrolment_requests.message
export const MESSAGE_MAX_LENGTH = 1000;

export function validateEnrolmentRequest(
  form: EnrolmentRequestForm,
): EnrolmentRequestErrors {
  const errors: EnrolmentRequestErrors = {};
  if (form.profileIds.length === 0) {
    errors.profileIds = tr("chooseWhoWouldAttend");
  }
  if (form.message.trim().length > MESSAGE_MAX_LENGTH) {
    errors.message = tr("theMessageCanHaveUpToMax", {
      max: MESSAGE_MAX_LENGTH,
    });
  }
  return errors;
}
