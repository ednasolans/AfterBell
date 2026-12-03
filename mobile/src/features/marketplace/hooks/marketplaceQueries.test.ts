import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  MARKETPLACE_ITEM,
  VALID_MARKETPLACE_ITEM_FORM as FORM,
} from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { createMarketplaceItem } from "../api/createMarketplaceItem";
import { fetchMarketplaceItem } from "../api/fetchMarketplaceItem";
import { fetchMyMarketplaceItems } from "../api/fetchMyMarketplaceItems";
import { updateMarketplaceItem } from "../api/updateMarketplaceItem";
import { marketplaceKeys } from "./marketplaceKeys";
import { useCreateMarketplaceItem } from "./useCreateMarketplaceItem";
import { useMarketplaceItem } from "./useMarketplaceItem";
import { useMyMarketplaceItems } from "./useMyMarketplaceItems";
import { useUpdateMarketplaceItem } from "./useUpdateMarketplaceItem";

jest.mock("../api/fetchMyMarketplaceItems", () => ({
  fetchMyMarketplaceItems: jest.fn(),
}));
jest.mock("../api/fetchMarketplaceItem", () => ({
  fetchMarketplaceItem: jest.fn(),
}));
jest.mock("../api/createMarketplaceItem", () => ({
  createMarketplaceItem: jest.fn(),
}));
jest.mock("../api/updateMarketplaceItem", () => ({
  updateMarketplaceItem: jest.fn(),
}));

const UPDATE = { id: "item-1", form: FORM, previousPhotos: [] };

function setup() {
  const queryClient = createTestQueryClient();
  return {
    queryClient,
    wrapper: createQueryClientWrapper(queryClient),
  };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("marketplace queries", () => {
  it("loads my items", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([MARKETPLACE_ITEM]);
    const { wrapper } = setup();

    const { result } = await renderHook(() => useMyMarketplaceItems(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([MARKETPLACE_ITEM]);
  });

  it("loads one item", async () => {
    jest.mocked(fetchMarketplaceItem).mockResolvedValue(MARKETPLACE_ITEM);
    const { wrapper } = setup();

    const { result } = await renderHook(() => useMarketplaceItem("item-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMarketplaceItem).toHaveBeenCalledWith("item-1");
    expect(result.current.data).toEqual(MARKETPLACE_ITEM);
  });
});

describe("marketplace mutations", () => {
  it("creates an item and refreshes the lists", async () => {
    jest.mocked(createMarketplaceItem).mockResolvedValue("item-9");
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = await renderHook(() => useCreateMarketplaceItem(), {
      wrapper,
    });

    await act(() => result.current.mutateAsync(FORM));

    expect(createMarketplaceItem).toHaveBeenCalledWith(FORM, expect.anything());
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: marketplaceKeys.all,
    });
  });

  it("keeps the error when creating fails", async () => {
    jest.mocked(createMarketplaceItem).mockRejectedValue(new Error("failed"));
    const { wrapper } = setup();
    const { result } = await renderHook(() => useCreateMarketplaceItem(), {
      wrapper,
    });

    await act(() => result.current.mutate(FORM));

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it("updates an item and refreshes the lists", async () => {
    jest.mocked(updateMarketplaceItem).mockResolvedValue(undefined);
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = await renderHook(() => useUpdateMarketplaceItem(), {
      wrapper,
    });

    await act(() => result.current.mutateAsync(UPDATE));

    expect(updateMarketplaceItem).toHaveBeenCalledWith(
      UPDATE,
      expect.anything(),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["marketplace-items"],
    });
  });

  it("keeps the error when updating fails", async () => {
    jest.mocked(updateMarketplaceItem).mockRejectedValue(new Error("failed"));
    const { wrapper } = setup();
    const { result } = await renderHook(() => useUpdateMarketplaceItem(), {
      wrapper,
    });

    await act(() => result.current.mutate(UPDATE));

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
