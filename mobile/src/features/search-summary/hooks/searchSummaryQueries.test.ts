import { act, renderHook, waitFor } from "@testing-library/react-native";

import { i18n } from "@/lib/i18n/i18n";
import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchSearchSummary } from "../api/fetchSearchSummary";
import { type SearchSummaryFilters, type SearchSummaryResult } from "../types";
import { searchSummaryKeys } from "./searchSummaryKeys";
import { useSearchSummary } from "./useSearchSummary";

jest.mock("../api/fetchSearchSummary", () => ({
  fetchSearchSummary: jest.fn(),
}));

const SWIMMING: SearchSummaryFilters = {
  ...NO_SEARCH_FILTERS,
  query: "swimming",
  city: "Lleida",
};
const MUSIC: SearchSummaryFilters = { ...SWIMMING, query: "music" };

beforeEach(() => {
  jest.clearAllMocks();
});

describe("searchSummaryKeys", () => {
  it("gives the same key to the same search written differently", () => {
    expect(
      searchSummaryKeys.forFilters({ ...SWIMMING, query: "  Swimming " }, "en"),
    ).toEqual(searchSummaryKeys.forFilters(SWIMMING, "en"));
    expect(
      searchSummaryKeys.forFilters({ ...SWIMMING, city: " " }, "en")[1].city,
    ).toBeNull();
  });

  it("gives another key to another search", () => {
    expect(searchSummaryKeys.forFilters(MUSIC, "en")).not.toEqual(
      searchSummaryKeys.forFilters(SWIMMING, "en"),
    );
  });
});

describe("useSearchSummary", () => {
  it("does not ask for a summary while it is disabled", async () => {
    const { result } = await renderHook(
      () => useSearchSummary(SWIMMING, false),
      {
        wrapper: createQueryClientWrapper(createTestQueryClient()),
      },
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(fetchSearchSummary).not.toHaveBeenCalled();
  });

  it("returns the summary of the search", async () => {
    jest
      .mocked(fetchSearchSummary)
      .mockResolvedValue({
        status: "READY",
        summary: "Two activities.",
        activityCount: 1,
      });
    const { result } = await renderHook(
      () => useSearchSummary(SWIMMING, true),
      {
        wrapper: createQueryClientWrapper(createTestQueryClient()),
      },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      status: "READY",
      summary: "Two activities.",
      activityCount: 1,
    });
    expect(fetchSearchSummary).toHaveBeenCalledWith(
      SWIMMING,
      "en",
      expect.anything(),
    );
  });

  it("never shows a late answer for the previous search", async () => {
    const answers = new Map<
      string | null,
      (value: SearchSummaryResult) => void
    >();
    jest.mocked(fetchSearchSummary).mockImplementation(
      (filters) =>
        new Promise((resolve) => {
          answers.set(filters.query, resolve);
        }),
    );
    const { result, rerender } = await renderHook(
      ({ filters }: { filters: SearchSummaryFilters }) =>
        useSearchSummary(filters, true),
      {
        initialProps: { filters: SWIMMING },
        wrapper: createQueryClientWrapper(createTestQueryClient()),
      },
    );
    await rerender({ filters: MUSIC });
    await waitFor(() => expect(answers.size).toBe(2));

    answers.get("music")?.({
      status: "READY",
      summary: "Music summary.",
      activityCount: 1,
    });
    answers.get("swimming")?.({
      status: "READY",
      summary: "Swimming summary.",
      activityCount: 1,
    });

    await waitFor(() =>
      expect(result.current.data).toEqual({
        status: "READY",
        summary: "Music summary.",
        activityCount: 1,
      }),
    );
  });
});

it("fetches the same search in the new language and reuses its own cached answer", async () => {
  jest
    .mocked(fetchSearchSummary)
    .mockImplementation(async (_filters, locale) => ({
      status: "READY",
      summary: locale === "ca" ? "Dues activitats." : "Two activities.",
      activityCount: 1,
    }));
  const { result, unmount } = await renderHook(
    () => useSearchSummary(SWIMMING, true),
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );

  try {
    await waitFor(() =>
      expect(result.current.data).toEqual({
        status: "READY",
        summary: "Two activities.",
        activityCount: 1,
      }),
    );
    await act(() => i18n.changeLanguage("ca"));
    await waitFor(() =>
      expect(result.current.data).toEqual({
        status: "READY",
        summary: "Dues activitats.",
        activityCount: 1,
      }),
    );
    expect(fetchSearchSummary).toHaveBeenCalledWith(
      SWIMMING,
      "ca",
      expect.anything(),
    );

    await act(() => i18n.changeLanguage("en"));
    expect(result.current.data).toEqual({
      status: "READY",
      summary: "Two activities.",
      activityCount: 1,
    });
    expect(fetchSearchSummary).toHaveBeenCalledTimes(2);
  } finally {
    await unmount();
    await i18n.changeLanguage("en");
  }
});
