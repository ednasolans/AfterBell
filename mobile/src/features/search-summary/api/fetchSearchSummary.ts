import { tr } from "@/lib/i18n/i18n";
import { type Language } from "@/lib/i18n/language";
import { supabase } from "@/lib/supabase";

import { type SearchSummaryFilters, type SearchSummaryResult } from "../types";

const OTHER_STATUSES = ["NO_RESULTS", "UNAVAILABLE", "RATE_LIMITED"] as const;

// A positive whole number, or null: "Based on N activities" is only shown
// when the function says how many results it used
function toActivityCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

// Anything the app does not understand is treated as UNAVAILABLE
export function toSearchSummaryResult(data: unknown): SearchSummaryResult {
  const body = (data ?? {}) as {
    status?: unknown;
    summary?: unknown;
    activityCount?: unknown;
  };
  if (body.status === "READY" && typeof body.summary === "string") {
    const summary = body.summary.trim();
    if (summary !== "") {
      return {
        status: "READY",
        summary,
        activityCount: toActivityCount(body.activityCount),
      };
    }
  }
  const other = OTHER_STATUSES.find((status) => status === body.status);
  return { status: other ?? "UNAVAILABLE" };
}

// Asks the Edge Function for an AI summary of the search. The LLM key never
// reaches the app. The signal cancels the request when the search changes.
export async function fetchSearchSummary(
  filters: SearchSummaryFilters,
  locale: Language,
  signal?: AbortSignal,
): Promise<SearchSummaryResult> {
  const { data, error } = await supabase.functions.invoke("summarize-search", {
    body: { ...filters, locale },
    signal,
  });
  if (error) {
    throw new Error(tr("theSearchSummaryCouldNotBeLoaded"));
  }
  return toSearchSummaryResult(data);
}
