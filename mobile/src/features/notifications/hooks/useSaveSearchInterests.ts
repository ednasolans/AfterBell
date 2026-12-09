import { useEffect, useRef } from "react";

import { saveSearchInterest } from "../api/saveSearchInterest";

// Saves each category the customer searches with (#159), once while the
// screen is open: saving it again only refreshes its date, so repeating it
// would only add requests. A failure is not shown, because the search works
// the same; the category is tried again the next time it is searched.
export function useSaveSearchInterests(categories: readonly string[]): void {
  const saved = useRef(new Set<string>());

  useEffect(() => {
    for (const category of categories) {
      if (saved.current.has(category)) {
        continue;
      }
      saved.current.add(category);
      saveSearchInterest(category).catch(() => {
        saved.current.delete(category);
      });
    }
  }, [categories]);
}