import { formatAmount } from "@/lib/price";

import {
  CLOTHING_SIZE_LABELS,
  MARKETPLACE_ITEM_TYPE_LABELS,
  type MarketplaceItem,
} from "./types";

// "12 €", "9,50 €", or "Free" for items given away
export function formatItemPrice(price: number): string {
  return price === 0 ? "Free" : `${formatAmount(price)} €`;
}

// "Clothing · 8 years", "Footwear · EU 38", or only the type
export function formatItemKind(item: MarketplaceItem): string {
  const type = MARKETPLACE_ITEM_TYPE_LABELS[item.type];
  if (item.clothingSize !== null) {
    return `${type} · ${CLOTHING_SIZE_LABELS[item.clothingSize]}`;
  }
  if (item.shoeSize !== null) {
    return `${type} · EU ${item.shoeSize}`;
  }
  return type;
}
