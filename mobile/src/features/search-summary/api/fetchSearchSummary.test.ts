import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";
import { supabase } from "@/lib/supabase";

import { type SearchSummaryFilters } from "../types";
import {
  fetchSearchSummary,
  toSearchSummaryResult,
} from "./fetchSearchSummary";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

const FILTERS: SearchSummaryFilters = {
  ...NO_SEARCH_FILTERS,
  query: "swimming",
  city: "Lleida",
  priceMax: 50,
  pricePeriod: "per_month",
};

function invokeReturns(result: { data: unknown; error: unknown }) {
  jest.mocked(supabase.functions.invoke).mockResolvedValue(result as never);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("fetchSearchSummary", () => {
  it("sends the filters and the signal to summarize-search", async () => {
    invokeReturns({
      data: { status: "READY", summary: "Two activities.", activityCount: 2 },
      error: null,
    });
    const signal = new AbortController().signal;
    await expect(fetchSearchSummary(FILTERS, "ca", signal)).resolves.toEqual({
      status: "READY",
      summary: "Two activities.",
      activityCount: 2,
    });
    expect(supabase.functions.invoke).toHaveBeenCalledWith("summarize-search", {
      body: { ...FILTERS, locale: "ca" },
      signal,
    });
  });

  it("throws a clear error when the function fails", async () => {
    invokeReturns({ data: null, error: new Error("401") });
    await expect(fetchSearchSummary(FILTERS, "en")).rejects.toThrow(
      "The search summary could not be loaded.",
    );
  });
});

describe("toSearchSummaryResult", () => {
  it("trims the summary", () => {
    expect(
      toSearchSummaryResult({
        status: "READY",
        summary: " Text. ",
        activityCount: 4,
      }),
    ).toEqual({
      status: "READY",
      summary: "Text.",
      activityCount: 4,
    });
  });

  it.each([
    ["missing", undefined],
    ["zero", 0],
    ["negative", -1],
    ["not whole", 2.5],
    ["text", "4"],
  ])("leaves out a count that is %s", (_name, activityCount) => {
    expect(
      toSearchSummaryResult({
        status: "READY",
        summary: "Text.",
        activityCount,
      }),
    ).toEqual({ status: "READY", summary: "Text.", activityCount: null });
  });

  it.each(["NO_RESULTS", "UNAVAILABLE", "RATE_LIMITED"] as const)(
    "keeps the %s status without a summary",
    (status) => {
      expect(toSearchSummaryResult({ status, summary: "ignored" })).toEqual({
        status,
      });
    },
  );

  it.each([
    ["an empty summary", { status: "READY", summary: "  " }],
    ["a summary that is not text", { status: "READY", summary: 5 }],
    ["an unknown status", { status: "SOMETHING_NEW" }],
    ["no body", null],
  ])("treats %s as UNAVAILABLE", (_name, data) => {
    expect(toSearchSummaryResult(data)).toEqual({ status: "UNAVAILABLE" });
  });
});
