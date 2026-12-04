import { tr } from "@/lib/i18n/i18n";

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;

// Pause after the last key before searching
export const SEARCH_DEBOUNCE_MS = 300;

// Functions, not constants: the text follows the language of the interface
export function searchTooShortMessage() {
  return tr("searchQueryTooShort", { min: SEARCH_MIN_LENGTH });
}

export function searchTooLongMessage() {
  return tr("searchQueryTooLong", { max: SEARCH_MAX_LENGTH });
}

// The text of the search with the spaces removed from both ends; '' means
// "no text", so every published item is returned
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
    return searchTooShortMessage();
  }
  return length > SEARCH_MAX_LENGTH ? searchTooLongMessage() : null;
}
