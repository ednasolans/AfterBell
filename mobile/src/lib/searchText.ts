export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;

// Pause after the last key before searching
export const SEARCH_DEBOUNCE_MS = 300;

export const SEARCH_TOO_SHORT_MESSAGE = `Type at least ${SEARCH_MIN_LENGTH} characters to search.`;
export const SEARCH_TOO_LONG_MESSAGE = `The search can have at most ${SEARCH_MAX_LENGTH} characters.`;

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
    return SEARCH_TOO_SHORT_MESSAGE;
  }
  return length > SEARCH_MAX_LENGTH ? SEARCH_TOO_LONG_MESSAGE : null;
}
