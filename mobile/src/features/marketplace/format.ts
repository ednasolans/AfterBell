import { formatDate, toIsoDate } from "@/lib/dates";
import { tr } from "@/lib/i18n/i18n";
import { formatAmount } from "@/lib/price";

import { clothingSizeLabel, itemTypeLabel } from "./labels";
import { type MarketplaceItem } from "./types";

// "12 €", "9,50 €", or "Free" for items given away
export function formatItemPrice(price: number): string {
  return price === 0 ? tr("free") : `${formatAmount(price)} €`;
}

// "Clothing · 8 years", "Footwear · EU 38", or only the type
export function formatItemKind(item: MarketplaceItem): string {
  const type = itemTypeLabel(item.type);
  if (item.clothingSize !== null) {
    return `${type} · ${clothingSizeLabel(item.clothingSize)}`;
  }
  if (item.shoeSize !== null) {
    return `${type} · ${tr("euShoeSize", { size: item.shoeSize })}`;
  }
  return type;
}

// "Published on 1 Dec 2026". The day is the local one: created_at is a UTC
// timestamp, and toIsoDate reads the date in the time zone of the phone
export function formatItemPublishedDate(createdAt: string): string {
  return tr("publishedOn", {
    date: formatDate(toIsoDate(new Date(createdAt))),
  });
}
