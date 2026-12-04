import { tr } from "@/lib/i18n/i18n";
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
    errors.title = tr("enterTheTitleOfTheItem");
  } else if (form.title.trim().length > TITLE_MAX_LENGTH) {
    errors.title = tr("itemTitleMaxLength", { max: TITLE_MAX_LENGTH });
  }
  if (form.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = tr("itemDescriptionMaxLength", {
      max: DESCRIPTION_MAX_LENGTH,
    });
  }
}

// 0 is a valid price: the item is given away
function validatePrice(
  form: MarketplaceItemForm,
  errors: MarketplaceItemErrors,
): void {
  if (form.price === null) {
    errors.price = tr("enterThePriceZeroToGiveItAway");
  } else if (form.price < 0) {
    errors.price = tr("priceMustBeZeroOrMore");
  } else if (form.price > PRICE_MAX) {
    errors.price = tr("priceMustBeBelowOneMillion");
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
    errors.category = tr("chooseACategory");
  }
  if (form.type === null) {
    errors.type = tr("chooseAType");
  }
  if (form.type === "clothing" && form.clothingSize === null) {
    errors.clothingSize = tr("chooseAClothingSize");
  }
  if (form.type === "footwear" && !isValidShoeSize(form.shoeSize)) {
    errors.shoeSize = tr("enterAShoeSizeFromTo", {
      min: SHOE_SIZE_MIN,
      max: SHOE_SIZE_MAX,
    });
  }
}

function validatePhotos(
  form: MarketplaceItemForm,
  errors: MarketplaceItemErrors,
): void {
  if (form.photos.length === 0) {
    errors.photos = tr("addAtLeastOnePhoto");
  } else if (form.photos.length > MAX_PHOTOS) {
    errors.photos = tr("youCanAddUpToPhotos", { max: MAX_PHOTOS });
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
