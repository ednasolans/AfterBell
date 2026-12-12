import { useState } from "react";

import { hasErrors } from "@/lib/validation";

import {
  EMPTY_MARKETPLACE_ITEM_FORM,
  type MarketplaceItemForm,
} from "../types";
import { validateMarketplaceItem } from "../validation";

import { type ListingSuggestion } from "../api/generateListingFromPhoto";

type UseMarketplaceItemFormOptions = {
  // Starting values: empty to create, the saved item to edit (or the values
  // suggested by the AI in #187)
  initialForm?: MarketplaceItemForm;
  // Saves the form; it must throw if saving fails
  onSubmit: (form: MarketplaceItemForm) => Promise<unknown>;
};

// The suggestion only fills a field that is still empty
function keep<T>(current: T, suggested: T | null): T {
  const isEmpty =
    current === null || (typeof current === "string" && current.trim() === "");
  return isEmpty && suggested !== null ? suggested : current;
}

export function useMarketplaceItemForm({
  initialForm = EMPTY_MARKETPLACE_ITEM_FORM,
  onSubmit,
}: UseMarketplaceItemFormOptions) {
  const [form, setForm] = useState<MarketplaceItemForm>(initialForm);
  const [submitted, setSubmitted] = useState(false);

  // Errors are only shown after the first attempt to save, then they update while typing
  const errors = submitted ? validateMarketplaceItem(form) : {};

  function updateField<K extends keyof MarketplaceItemForm>(
    field: K,
    value: MarketplaceItemForm[K],
  ) {
    setForm((previous) => {
      const next = { ...previous, [field]: value };
      // A size only makes sense for its type: a new type starts without sizes
      if (field === "type" && value !== previous.type) {
        return { ...next, clothingSize: null, shoeSize: null };
      }
      return next;
    });
  }

    // Fills the empty fields with the AI suggestion (#187): what the seller
  // already wrote always wins, and nothing is saved until they publish
  function fillEmptyFields(suggestion: ListingSuggestion) {
    setForm((previous) => ({
      ...previous,
      title: keep(previous.title, suggestion.title),
      description: keep(previous.description, suggestion.description),
      category: keep(previous.category, suggestion.category),
      type: keep(previous.type, suggestion.type),
    }));
  }

  // Returns true when the item has been saved
  async function submit(): Promise<boolean> {
    setSubmitted(true);
    if (hasErrors(validateMarketplaceItem(form))) {
      return false;
    }
    try {
      await onSubmit(form);
      return true;
    } catch {
      // The mutation keeps the error, and the form shows it
      return false;
    }
  }

  return { form, updateField, fillEmptyFields, errors, submit };
}
