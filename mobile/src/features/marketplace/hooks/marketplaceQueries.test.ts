import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  MARKETPLACE_ITEM,
  VALID_MARKETPLACE_ITEM_FORM as FORM,
} from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { changeMarketplaceItemStatus } from "../api/changeMarketplaceItemStatus";
import { createMarketplaceItem } from "../api/createMarketplaceItem";
import { deleteMarketplaceItem } from "../api/deleteMarketplaceItem";
import { fetchMarketplaceItem } from "../api/fetchMarketplaceItem";
import { fetchMarketplaceItemDetail } from "../api/fetchMarketplaceItemDetail";
import { fetchMarketplaceMaxPrice } from "../api/fetchMarketplaceMaxPrice";
import { fetchMyMarketplaceItems } from "../api/fetchMyMarketplaceItems";
import { searchMarketplaceItems } from "../api/searchMarketplaceItems";
import { updateMarketplaceItem } from "../api/updateMarketplaceItem";
import { NO_MARKETPLACE_FILTERS } from "../types";
import { marketplaceKeys } from "./marketplaceKeys";
import { useChangeMarketplaceItemStatus } from "./useChangeMarketplaceItemStatus";
import { useCreateMarketplaceItem } from "./useCreateMarketplaceItem";
import { useDeleteMarketplaceItem } from "./useDeleteMarketplaceItem";
import { useMarketplaceItem } from "./useMarketplaceItem";
import { useMarketplaceItemDetail } from "./useMarketplaceItemDetail";
import { useMarketplaceMaxPrice } from "./useMarketplaceMaxPrice";
import { useMyMarketplaceItems } from "./useMyMarketplaceItems";
import { useSearchMarketplaceItems } from "./useSearchMarketplaceItems";
import { useUpdateMarketplaceItem } from "./useUpdateMarketplaceItem";

jest.mock("../api/fetchMyMarketplaceItems", () => ({
  fetchMyMarketplaceItems: jest.fn(),
}));
jest.mock("../api/fetchMarketplaceItem", () => ({
  fetchMarketplaceItem: jest.fn(),
}));
jest.mock("../api/fetchMarketplaceItemDetail", () => ({
  fetchMarketplaceItemDetail: jest.fn(),
}));
jest.mock("../api/fetchMarketplaceMaxPrice", () => ({
  fetchMarketplaceMaxPrice: jest.fn(),
}));
jest.mock("../api/searchMarketplaceItems", () => ({
  searchMarketplaceItems: jest.fn(),
}));
jest.mock("../api/createMarketplaceItem", () => ({
  createMarketplaceItem: jest.fn(),
}));
jest.mock("../api/updateMarketplaceItem", () => ({
  updateMarketplaceItem: jest.fn(),
}));
jest.mock("../api/changeMarketplaceItemStatus", () => ({
  changeMarketplaceItemStatus: jest.fn(),
}));
jest.mock("../api/deleteMarketplaceItem", () => ({
  deleteMarketplaceItem: jest.fn(),
}));

const UPDATE = { id: "item-1", form: FORM, previousPhotos: [] };
const MARK_AS_SOLD = { id: "item-1", status: "sold" as const };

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

  it("loads the detail of an item", async () => {
    const detail = { item: MARKETPLACE_ITEM, isMine: false };
    jest.mocked(fetchMarketplaceItemDetail).mockResolvedValue(detail);
    const { wrapper } = setup();

    const { result } = await renderHook(
      () => useMarketplaceItemDetail("item-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMarketplaceItemDetail).toHaveBeenCalledWith("item-1");
    expect(result.current.data).toEqual(detail);
  });
});

describe("useSearchMarketplaceItems", () => {
  it("searches with the text and the filters", async () => {
    jest.mocked(searchMarketplaceItems).mockResolvedValue([MARKETPLACE_ITEM]);
    const { wrapper } = setup();

    const { result } = await renderHook(
      () => useSearchMarketplaceItems("shirt", NO_MARKETPLACE_FILTERS),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchMarketplaceItems).toHaveBeenCalledWith(
      "shirt",
      NO_MARKETPLACE_FILTERS,
    );
    expect(result.current.data).toEqual([MARKETPLACE_ITEM]);
  });
});

describe("useMarketplaceMaxPrice", () => {
  it("loads the top of the price slider", async () => {
    jest.mocked(fetchMarketplaceMaxPrice).mockResolvedValue(61);
    const { wrapper } = setup();

    const { result } = await renderHook(() => useMarketplaceMaxPrice(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(61);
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

describe("seller mutations", () => {
  it("marks an item as sold and takes it out of the cached search", async () => {
    jest.mocked(changeMarketplaceItemStatus).mockResolvedValue(undefined);
    const { queryClient, wrapper } = setup();
    // A search already in the cache, as if the Marketplace tab had been opened
    const searchKey = marketplaceKeys.search("", NO_MARKETPLACE_FILTERS);
    queryClient.setQueryData(searchKey, [MARKETPLACE_ITEM]);
    const { result } = await renderHook(
      () => useChangeMarketplaceItemStatus(),
      { wrapper },
    );

    await act(() => result.current.mutateAsync(MARK_AS_SOLD));

    expect(changeMarketplaceItemStatus).toHaveBeenCalledWith(
      MARK_AS_SOLD,
      expect.anything(),
    );
    // Stale: the next time the search is shown it asks the database again,
    // which no longer returns the sold item
    expect(queryClient.getQueryState(searchKey)?.isInvalidated).toBe(true);
  });

  it("keeps the error when the status cannot be changed", async () => {
    jest
      .mocked(changeMarketplaceItemStatus)
      .mockRejectedValue(new Error("failed"));
    const { wrapper } = setup();
    const { result } = await renderHook(
      () => useChangeMarketplaceItemStatus(),
      { wrapper },
    );

    await act(() => result.current.mutate(MARK_AS_SOLD));

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it("deletes an item and refreshes the lists", async () => {
    jest.mocked(deleteMarketplaceItem).mockResolvedValue(undefined);
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = await renderHook(() => useDeleteMarketplaceItem(), {
      wrapper,
    });

    await act(() => result.current.mutateAsync("item-1"));

    expect(deleteMarketplaceItem).toHaveBeenCalledWith(
      "item-1",
      expect.anything(),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: marketplaceKeys.all,
    });
  });

  it("keeps the error when deleting fails", async () => {
    jest.mocked(deleteMarketplaceItem).mockRejectedValue(new Error("failed"));
    const { wrapper } = setup();
    const { result } = await renderHook(() => useDeleteMarketplaceItem(), {
      wrapper,
    });

    await act(() => result.current.mutate("item-1"));

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
