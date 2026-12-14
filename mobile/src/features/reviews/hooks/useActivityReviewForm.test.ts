import { act, renderHook } from "@testing-library/react-native";

import { EMPTY_ACTIVITY_REVIEW_FORM, type ActivityReviewForm } from "../types";
import { useActivityReviewForm } from "./useActivityReviewForm";

const VALID: ActivityReviewForm = { rating: 4, body: "Great", photos: [] };

async function submitAndRead(result: {
  current: ReturnType<typeof useActivityReviewForm>;
}) {
  let saved: boolean | undefined;
  await act(async () => {
    saved = await result.current.submit();
  });
  return saved;
}

describe("useActivityReviewForm", () => {
  it("starts empty, without visible errors", async () => {
    const { result } = await renderHook(() =>
      useActivityReviewForm({ onSubmit: jest.fn() }),
    );

    expect(result.current.form).toEqual(EMPTY_ACTIVITY_REVIEW_FORM);
    expect(result.current.errors).toEqual({});
  });

  it("starts with the given values, to edit a review", async () => {
    const { result } = await renderHook(() =>
      useActivityReviewForm({ initialForm: VALID, onSubmit: jest.fn() }),
    );

    expect(result.current.form).toEqual(VALID);
  });

  it("changes a field", async () => {
    const { result } = await renderHook(() =>
      useActivityReviewForm({ initialForm: VALID, onSubmit: jest.fn() }),
    );

    await act(() => result.current.updateField("rating", 2));

    expect(result.current.form.rating).toBe(2);
  });

  it("does not save an invalid form and shows its errors", async () => {
    const onSubmit = jest.fn();
    const { result } = await renderHook(() =>
      useActivityReviewForm({ onSubmit }),
    );

    const saved = await submitAndRead(result);

    expect(saved).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.errors.rating).toBeDefined();
  });

  it("updates the errors while typing after the first attempt", async () => {
    const { result } = await renderHook(() =>
      useActivityReviewForm({ onSubmit: jest.fn() }),
    );
    await submitAndRead(result);

    await act(() => result.current.updateField("rating", 5));

    expect(result.current.errors.rating).toBeUndefined();
  });

  it("saves a valid form", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { result } = await renderHook(() =>
      useActivityReviewForm({ initialForm: VALID, onSubmit }),
    );

    const saved = await submitAndRead(result);

    expect(saved).toBe(true);
    expect(onSubmit).toHaveBeenCalledWith(VALID);
  });

  it("reports that saving failed", async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error("failed"));
    const { result } = await renderHook(() =>
      useActivityReviewForm({ initialForm: VALID, onSubmit }),
    );

    expect(await submitAndRead(result)).toBe(false);
  });
});
