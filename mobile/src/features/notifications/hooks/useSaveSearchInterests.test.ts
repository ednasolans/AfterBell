import { act, renderHook } from "@testing-library/react-native";

import { saveSearchInterest } from "../api/saveSearchInterest";
import { useSaveSearchInterests } from "./useSaveSearchInterests";

jest.mock("../api/saveSearchInterest", () => ({
  saveSearchInterest: jest.fn(),
}));

const mockSave = jest.mocked(saveSearchInterest);

function renderInterests(categories: string[]) {
  return renderHook(
    ({ list }: { list: string[] }) => useSaveSearchInterests(list),
    { initialProps: { list: categories } },
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  mockSave.mockResolvedValue(undefined);
});

describe("useSaveSearchInterests", () => {
  it("saves nothing without categories", async () => {
    await renderInterests([]);

    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves each searched category once while the screen is open", async () => {
    const { rerender } = await renderInterests(["music"]);

    await rerender({ list: ["music", "swimming"] });
    await rerender({ list: ["swimming"] });
    await rerender({ list: ["music"] });

    expect(mockSave.mock.calls).toEqual([["music"], ["swimming"]]);
  });

  it("tries a category again when saving it failed", async () => {
    mockSave.mockRejectedValueOnce(new Error("Network request failed"));
    const { rerender } = await renderInterests(["music"]);
    // Lets the failed request finish
    await act(async () => {
      await Promise.resolve();
    });

    await rerender({ list: [] });
    await rerender({ list: ["music"] });

    expect(mockSave).toHaveBeenCalledTimes(2);
  });
});