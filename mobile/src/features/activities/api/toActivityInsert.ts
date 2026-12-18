import { type TablesInsert } from "@/lib/database.types";
import { emptyToNull } from "@/lib/text";

import { type ActivityForm } from "../types";

export type ActivityInsert = TablesInsert<"activities">;

// Converts a validated form into a database row (camelCase -> snake_case).
// Used to create and to update: the type and the dates can be changed later.
// provider_id is not sent: the database fills it with the logged-in user.
export function toActivityInsert(form: ActivityForm): ActivityInsert {
  const { price, pricePeriod, addressId, category, unlimitedParticipants } =
    form;
  const maxParticipants = unlimitedParticipants ? null : form.maxParticipants;
  if (
    price === null ||
    pricePeriod === null ||
    addressId === null ||
    category === null ||
    (!unlimitedParticipants && maxParticipants === null)
  ) {
    throw new Error("The activity must be validated before saving it");
  }

  return {
    title: form.title.trim(),
    description: emptyToNull(form.description),
    category,
    is_tutor: form.isTutor,
    type: form.type,
    ...(form.type === "event" ? { event_type: form.eventType } : {}),
    // The database rejects dates on a whole-year activity, so changing the
    // type to whole-year must clear them
    start_date: form.type === "whole_year" ? null : form.startDate,
    end_date: form.type === "whole_year" ? null : form.endDate,
    target_age_ranges: form.targetAgeRanges,
    // An empty array fails is_valid_schedule; dated activities allow NULL.
    schedule:
      form.type !== "whole_year" && form.schedule.length === 0
        ? null
        : form.schedule.map(({ day, startTime, endTime }) => ({
            day,
            startTime,
            endTime,
          })),
    price,
    price_period: pricePeriod,
    // An empty maximum is only accepted together with "no limit"
    max_participants: maxParticipants,
    unlimited_participants: unlimitedParticipants,
    address_id: addressId,
  };
}
