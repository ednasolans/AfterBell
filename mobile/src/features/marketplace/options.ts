import { type SelectOption } from "@/components/Select";

import {
  CLOTHING_SIZE_LABELS,
  CLOTHING_SIZES,
  MARKETPLACE_ITEM_TYPE_LABELS,
  MARKETPLACE_ITEM_TYPES,
  type ClothingSize,
  type MarketplaceItemType,
} from "./types";
import { SHOE_SIZE_MAX, SHOE_SIZE_MIN } from "./validation";

export const ITEM_TYPE_OPTIONS: SelectOption<MarketplaceItemType>[] =
  MARKETPLACE_ITEM_TYPES.map((type) => ({
    value: type,
    label: MARKETPLACE_ITEM_TYPE_LABELS[type],
  }));

export const CLOTHING_SIZE_OPTIONS: SelectOption<ClothingSize>[] =
  CLOTHING_SIZES.map((size) => ({
    value: size,
    label: CLOTHING_SIZE_LABELS[size],
  }));

// EU sizes, as text: Select only takes string values
export const SHOE_SIZE_OPTIONS: SelectOption<string>[] = Array.from(
  { length: SHOE_SIZE_MAX - SHOE_SIZE_MIN + 1 },
  (_, index) => {
    const size = String(SHOE_SIZE_MIN + index);
    return { value: size, label: size };
  },
);
