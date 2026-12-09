import { act, renderHook } from "@testing-library/react-native";

import { VALID_MARKETPLACE_ITEM_FORM as VALID } from "@/test-utils/marketplaceItemFixtures";

import { EMPTY_MARKETPLACE_ITEM_FORM } from "../types";
import { useMarketplaceItemForm } from "./useMarketplaceItemForm";

describe("useMarketplaceItemForm", () => {
  it("starts empty, without visible errors", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ onSubmit: jest.fn() }),
    );

    expect(result.current.form).toEqual(EMPTY_MARKETPLACE_ITEM_FORM);
    expect(result.current.errors).toEqual({});
  });

  it("starts with the given values, to edit an item", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ initialForm: VALID, onSubmit: jest.fn() }),
    );

    expect(result.current.form).toEqual(VALID);
  });

  it("changes a field", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ initialForm: VALID, onSubmit: jest.fn() }),
    );

    await act(() => result.current.updateField("title", "Boots"));

    expect(result.current.form.title).toBe("Boots");
  });

  it("clears the sizes when the type changes", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ initialForm: VALID, onSubmit: jest.fn() }),
    );

    await act(() => result.current.updateField("type", "footwear"));

    expect(result.current.form.type).toBe("footwear");
    expect(result.current.form.clothingSize).toBeNull();
  });

  it("keeps the size when the same type is chosen again", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ initialForm: VALID, onSubmit: jest.fn() }),
    );

    await act(() => result.current.updateField("type", "clothing"));

    expect(result.current.form.clothingSize).toBe("8y");
  });

  it("does not save an invalid form and shows its errors", async () => {
    const onSubmit = jest.fn();
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ onSubmit }),
    );

    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.submit();
    });

    expect(saved).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.errors.title).toBeDefined();
    expect(result.current.errors.photos).toBeDefined();
  });

  it("saves a valid form", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ initialForm: VALID, onSubmit }),
    );

    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.submit();
    });

    expect(saved).toBe(true);
    expect(onSubmit).toHaveBeenCalledWith(VALID);
  });

  it("reports that saving failed", async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error("failed"));
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ initialForm: VALID, onSubmit }),
    );

    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.submit();
    });

    expect(saved).toBe(false);
  });

    it("fills the empty fields with the AI suggestion", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ onSubmit: jest.fn() }),
    );

    await act(() =>
      result.current.fillEmptyFields({
        title: "Football boots",
        description: "Black boots with studs.",
        type: "footwear",
        category: "football",
      }),
    );

    expect(result.current.form).toMatchObject({
      title: "Football boots",
      description: "Black boots with studs.",
      type: "footwear",
      category: "football",
    });
  });

  it("never overwrites what the seller wrote", async () => {
    const { result } = await renderHook(() =>
      useMarketplaceItemForm({ onSubmit: jest.fn() }),
    );
    await act(() => result.current.updateField("title", "My boots"));
    await act(() => result.current.updateField("type", "clothing"));

    await act(() =>
      result.current.fillEmptyFields({
        title: "Football boots",
        description: "Black boots with studs.",
        type: "footwear",
        category: null,
      }),
    );

    expect(result.current.form.title).toBe("My boots");
    expect(result.current.form.type).toBe("clothing");
    expect(result.current.form.description).toBe("Black boots with studs.");
    expect(result.current.form.category).toBeNull();
  });
});
