import { type TablesInsert } from "@/lib/database.types";
import { emptyToNull } from "@/lib/text";

import { type MarketplaceItemForm } from "../types";

// Every column the app writes, except the photos, which are known only after
// uploading them. seller_id and status are never sent.
export type MarketplaceItemFields = Omit<
  TablesInsert<"marketplace_items">,
  "photos"
>;

// Converts a validated form into a row (camelCase -> snake_case). Used to
// create and to update.
export function toMarketplaceItemInsert(
  form: MarketplaceItemForm,
): MarketplaceItemFields {
  const { price, category, type } = form;
  if (price === null || category === null || type === null) {
    throw new Error("The item must be validated before saving it");
  }
  return {
    title: form.title.trim(),
    description: emptyToNull(form.description),
    price,
    category,
    type,
    // The database only accepts the size of the item's type, so changing the
    // type must clear the other size
    clothing_size: type === "clothing" ? form.clothingSize : null,
    shoe_size: type === "footwear" ? form.shoeSize : null,
  };
}
