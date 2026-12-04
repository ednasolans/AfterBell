import { tr } from "@/lib/i18n/i18n";

import {
  MARKETPLACE_ITEM_STATUS_LABEL_KEYS,
  MARKETPLACE_ITEM_TYPE_LABEL_KEYS,
  type ClothingSize,
  type MarketplaceItemStatus,
  type MarketplaceItemType,
} from "./types";

export function itemTypeLabel(type: MarketplaceItemType): string {
  return tr(MARKETPLACE_ITEM_TYPE_LABEL_KEYS[type]);
}

export function itemStatusLabel(status: MarketplaceItemStatus): string {
  return tr(MARKETPLACE_ITEM_STATUS_LABEL_KEYS[status]);
}

// "8 years" for the sizes of children ("8y"), "XL" for the ones of adults
export function clothingSizeLabel(size: ClothingSize): string {
  const years = /^(\d+)y$/.exec(size)?.[1];
  return years === undefined ? size.toUpperCase() : tr("yearsSize", { years });
}
