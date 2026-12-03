import { type Activity, toActivity } from "@/lib/activity";
import {
  NO_SEARCH_FILTERS,
  SEARCH_FILTER_ERROR_MESSAGES,
  type SearchFilters,
  toSearchFilterArgs,
} from "@/lib/searchFilters";
import { supabase } from "@/lib/supabase";

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_PAGE_SIZE = 20;

export const SEARCH_TOO_SHORT_MESSAGE = `Type at least ${SEARCH_MIN_LENGTH} characters to search.`;
export const SEARCH_TOO_LONG_MESSAGE = `The search can have at most ${SEARCH_MAX_LENGTH} characters.`;

// The message for each error that search_activities raises for invalid values
export const SEARCH_ERROR_MESSAGES: Record<string, string> = {
  search_query_too_short: SEARCH_TOO_SHORT_MESSAGE,
  search_query_too_long: SEARCH_TOO_LONG_MESSAGE,
  ...SEARCH_FILTER_ERROR_MESSAGES,
};

// The text of the search with the spaces removed from both ends; '' means
// "no text", so every published activity is returned
export function trimSearchQuery(query: string): string {
  return query.trim();
}

// null when the text can be searched, otherwise the message for the customer.
// The database checks the same limits: this only avoids a useless request.
export function validateSearchQuery(query: string): string | null {
  const length = trimSearchQuery(query).length;
  if (length === 0) {
    return null;
  }
  if (length < SEARCH_MIN_LENGTH) {
    return SEARCH_TOO_SHORT_MESSAGE;
  }
  return length > SEARCH_MAX_LENGTH ? SEARCH_TOO_LONG_MESSAGE : null;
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
  return new Error(SEARCH_ERROR_MESSAGES[error.message] ?? error.message);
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
