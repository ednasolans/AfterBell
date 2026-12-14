import { type ActivityReviewForm } from "../types";
import { toActivityReviewFields } from "./toActivityReviewFields";

const FORM: ActivityReviewForm = { rating: 5, body: "Great", photos: [] };

describe("toActivityReviewFields", () => {
  it("keeps the rating and the text", () => {
    expect(toActivityReviewFields(FORM)).toEqual({ rating: 5, body: "Great" });
  });

  it("trims the text", () => {
    expect(toActivityReviewFields({ ...FORM, body: "  Great  " }).body).toBe(
      "Great",
    );
  });

  it.each(["", "   "])("saves the text %j as null", (body) => {
    expect(toActivityReviewFields({ ...FORM, body }).body).toBeNull();
  });

  it("throws when the form was not validated", () => {
    expect(() => toActivityReviewFields({ ...FORM, rating: null })).toThrow(
      "not validated",
    );
  });

  it("does not change the form", () => {
    const form = { ...FORM, body: "  Great  " };
    const copy = structuredClone(form);

    toActivityReviewFields(form);

    expect(form).toEqual(copy);
  });
});
