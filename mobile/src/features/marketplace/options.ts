import { type SelectOption } from "@/components/Select";

import { clothingSizeLabel, itemTypeLabel } from "./labels";
import {
  CLOTHING_SIZES,
  MARKETPLACE_ITEM_TYPES,
  type ClothingSize,
  type MarketplaceItemType,
} from "./types";
import { SHOE_SIZE_MAX, SHOE_SIZE_MIN } from "./validation";

// Functions, not constants: the labels follow the language of the interface
export function itemTypeOptions(): SelectOption<MarketplaceItemType>[] {
  return MARKETPLACE_ITEM_TYPES.map((type) => ({
    value: type,
    label: itemTypeLabel(type),
  }));
}

export function clothingSizeOptions(): SelectOption<ClothingSize>[] {
  return CLOTHING_SIZES.map((size) => ({
    value: size,
    label: clothingSizeLabel(size),
  }));
}

// EU sizes, as text: Select only takes string values
export const SHOE_SIZE_OPTIONS: SelectOption<string>[] = Array.from(
  { length: SHOE_SIZE_MAX - SHOE_SIZE_MIN + 1 },
  (_, index) => {
    const size = String(SHOE_SIZE_MIN + index);
    return { value: size, label: size };
  },
);
