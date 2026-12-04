import { type Activity, toActivity } from "@/lib/activity";
import {
  NO_SEARCH_FILTERS,
  searchFilterErrorMessage,
  type SearchFilters,
  toSearchFilterArgs,
} from "@/lib/searchFilters";
import {
  searchTooLongMessage,
  searchTooShortMessage,
  trimSearchQuery,
  validateSearchQuery,
} from "@/lib/searchText";
import { supabase } from "@/lib/supabase";

export const SEARCH_PAGE_SIZE = 20;

// The message for the customer of each error that search_activities raises
// for an invalid text or invalid filters
export function searchErrorMessage(code: string): string {
  if (code === "search_query_too_short") return searchTooShortMessage();
  if (code === "search_query_too_long") return searchTooLongMessage();
  return searchFilterErrorMessage(code) ?? code;
}

// The arguments of search_activities and count_search_activities for a text
// and filters. Throws the message for the customer when they are not valid.
function toSearchArgs(query: string, filters: SearchFilters) {
  const invalid = validateSearchQuery(query);
  if (invalid) {
    throw new Error(invalid);
  }
  return { p_query: trimSearchQuery(query), ...toSearchFilterArgs(filters) };
}

function toSearchError(error: { message: string }): Error {
  return new Error(searchErrorMessage(error.message));
}

// One page of published activities (tutor offers included) of providers with
// an approved profile that match the text and every filter, most relevant
// first. Page 0 is the first page.
export async function searchActivities(
  query: string,
  filters: SearchFilters = NO_SEARCH_FILTERS,
  page = 0,
): Promise<Activity[]> {
  const { data, error } = await supabase.rpc("search_activities", {
    ...toSearchArgs(query, filters),
    p_limit: SEARCH_PAGE_SIZE,
    p_offset: page * SEARCH_PAGE_SIZE,
  });
  if (error) {
    throw toSearchError(error);
  }
  return data.map((row) => toActivity(row));
}

// How many activities searchActivities finds, across every page
export async function countSearchActivities(
  query: string,
  filters: SearchFilters = NO_SEARCH_FILTERS,
): Promise<number> {
  const { data, error } = await supabase.rpc(
    "count_search_activities",
    toSearchArgs(query, filters),
  );
  if (error) {
    throw toSearchError(error);
  }
  return data;
}
