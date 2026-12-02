import { isBlank } from "@/lib/validation";

import { type MarketplaceItemForm } from "./types";

export type MarketplaceItemErrors = Partial<
  Record<keyof MarketplaceItemForm, string>
>;

// Same limits as the CHECK constraints of marketplace_items
export const TITLE_MAX_LENGTH = 80;
export const DESCRIPTION_MAX_LENGTH = 1000;
// NUMERIC(8, 2)
export const PRICE_MAX = 999999.99;
// EU sizes
export const SHOE_SIZE_MIN = 16;
export const SHOE_SIZE_MAX = 48;
export const MAX_PHOTOS = 5;

function validateDetails(
  form: MarketplaceItemForm,
  errors: MarketplaceItemErrors,
): void {
  if (isBlank(form.title)) {
    errors.title = "Enter the title of the item";
  } else if (form.title.trim().length > TITLE_MAX_LENGTH) {
    errors.title = `The title can have up to ${TITLE_MAX_LENGTH} characters`;
  }
  if (form.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `The description can have up to ${DESCRIPTION_MAX_LENGTH} characters`;
  }
}

// 0 is a valid price: the item is given away
function validatePrice(
  form: MarketplaceItemForm,
  errors: MarketplaceItemErrors,
): void {
  if (form.price === null) {
    errors.price = "Enter the price (0 to give it away)";
  } else if (form.price < 0) {
    errors.price = "The price must be 0 or more";
  } else if (form.price > PRICE_MAX) {
    errors.price = "The price must be less than 1,000,000 €";
  }
}

function isValidShoeSize(size: number | null): boolean {
  return (
    size !== null &&
    Number.isInteger(size) &&
    size >= SHOE_SIZE_MIN &&
    size <= SHOE_SIZE_MAX
  );
}

// Same rule as marketplace_item_size_matches_type: only clothing has a
// clothing size and only footwear a shoe size
function validateKind(
  form: MarketplaceItemForm,
  errors: MarketplaceItemErrors,
): void {
  if (form.category === null) {
    errors.category = "Choose a category";
  }
  if (form.type === null) {
    errors.type = "Choose a type";
  }
  if (form.type === "clothing" && form.clothingSize === null) {
    errors.clothingSize = "Choose a clothing size";
  }
  if (form.type === "footwear" && !isValidShoeSize(form.shoeSize)) {
    errors.shoeSize = `Enter a shoe size from ${SHOE_SIZE_MIN} to ${SHOE_SIZE_MAX}`;
  }
}

function validatePhotos(
  form: MarketplaceItemForm,
  errors: MarketplaceItemErrors,
): void {
  if (form.photos.length === 0) {
    errors.photos = "Add at least one photo";
  } else if (form.photos.length > MAX_PHOTOS) {
    errors.photos = `You can add up to ${MAX_PHOTOS} photos`;
  }
}

export function validateMarketplaceItem(
  form: MarketplaceItemForm,
): MarketplaceItemErrors {
  const errors: MarketplaceItemErrors = {};
  validateDetails(form, errors);
  validatePrice(form, errors);
  validateKind(form, errors);
  validatePhotos(form, errors);
  return errors;
}
