import { type ActivityForm } from "../types";
import { toActivityInsert } from "./toActivityInsert";

const VALID_FORM: ActivityForm = {
  isTutor: true,
  languages: [],
  title: "  Swimming for kids ",
  description: "   ",
  category: "swimming",
  type: "whole_year",
  eventType: null,
  startDate: null,
  endDate: null,
  targetAgeRanges: ["7-9", "10-12"],
  schedule: [{ day: "tuesday", startTime: "17:00", endTime: "18:00" }],
  price: 30,
  pricePeriod: "per_month",
  maxParticipants: 12,
  unlimitedParticipants: false,
  addressId: "address-1",
  photos: [],
};

describe("toActivityInsert", () => {
  it("converts every field to its database column", () => {
    expect(toActivityInsert(VALID_FORM)).toEqual({
      title: "Swimming for kids",
      description: null,
      category: "swimming",
      is_tutor: true,
      type: "whole_year",
      start_date: null,
      end_date: null,
      target_age_ranges: ["7-9", "10-12"],
      schedule: [{ day: "tuesday", startTime: "17:00", endTime: "18:00" }],
      price: 30,
      price_period: "per_month",
      max_participants: 12,
      unlimited_participants: false,
      address_id: "address-1",
    });
  });

  it("does not send provider_id, so the database fills it", () => {
    const row = toActivityInsert(VALID_FORM);
    expect(row).not.toHaveProperty("provider_id");
  });

  it("keeps a description that has text, without surrounding spaces", () => {
    const row = toActivityInsert({
      ...VALID_FORM,
      description: " Small groups ",
    });
    expect(row.description).toBe("Small groups");
  });

  it("copies schedule objects into plain JSON objects", () => {
    const row = toActivityInsert({
      ...VALID_FORM,
      schedule: [
        { day: "monday", startTime: "17:00", endTime: "18:00" },
        { day: "friday", startTime: "10:00", endTime: "11:30" },
      ],
    });
    expect(row.schedule).toEqual([
      { day: "monday", startTime: "17:00", endTime: "18:00" },
      { day: "friday", startTime: "10:00", endTime: "11:30" },
    ]);
  });

  it.each<Partial<ActivityForm>>([
    { price: null },
    { pricePeriod: null },
    { maxParticipants: null },
    { category: null },
    { addressId: null },
  ])("throws if the activity was not validated (%o)", (changes) => {
    expect(() => toActivityInsert({ ...VALID_FORM, ...changes })).toThrow();
  });

  it("sends the type and the dates of a temporary activity", () => {
    const row = toActivityInsert({
      ...VALID_FORM,
      type: "temporary",
      startDate: "2027-07-01",
      endDate: "2027-07-15",
    });

    expect(row.type).toBe("temporary");
    expect(row.start_date).toBe("2027-07-01");
    expect(row.end_date).toBe("2027-07-15");
  });

  it("clears the dates when the activity becomes whole-year", () => {
    const row = toActivityInsert({
      ...VALID_FORM,
      startDate: "2027-07-01",
      endDate: "2027-07-15",
    });

    expect(row.start_date).toBeNull();
    expect(row.end_date).toBeNull();
  });

  it("sends no maximum when there is no limit", () => {
    const row = toActivityInsert({
      ...VALID_FORM,
      maxParticipants: 12,
      unlimitedParticipants: true,
    });
    expect(row.max_participants).toBeNull();
    expect(row.unlimited_participants).toBe(true);
  });

  it("needs a maximum when there is a limit", () => {
    expect(() =>
      toActivityInsert({ ...VALID_FORM, maxParticipants: null }),
    ).toThrow("The activity must be validated before saving it");
  });
  describe.each(["event", "temporary"] as const)("%s persistence", (type) => {
    const form: ActivityForm = {
      ...VALID_FORM,
      type,
      startDate: "2027-07-01",
      endDate: "2027-07-15",
    };

    it("preserves the type, dates and weekly slots", () => {
      expect(toActivityInsert(form)).toMatchObject({
        type,
        start_date: "2027-07-01",
        end_date: "2027-07-15",
        schedule: form.schedule,
      });
    });

    it("sends NULL when there are no weekly slots", () => {
      const withoutSchedule = { ...form, schedule: [] };
      const before = JSON.parse(JSON.stringify(withoutSchedule));

      expect(toActivityInsert(withoutSchedule)).toMatchObject({
        type,
        start_date: form.startDate,
        end_date: form.endDate,
        schedule: null,
      });
      expect(withoutSchedule).toEqual(before);
    });

    it("clears dates when switching to a whole-year activity", () => {
      expect(toActivityInsert({ ...form, type: "whole_year" })).toMatchObject({
        type: "whole_year",
        start_date: null,
        end_date: null,
        schedule: form.schedule,
      });
      expect(form.startDate).toBe("2027-07-01");
      expect(form.endDate).toBe("2027-07-15");
    });
  });
});
