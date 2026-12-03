import { type Tables } from "@/lib/database.types";

import {
  type ClothingSize,
  type MarketplaceItem,
  type MarketplaceItemForm,
  type MarketplaceItemStatus,
  type MarketplaceItemType,
} from "../types";

export type MarketplaceItemRow = Tables<"marketplace_items">;

export function toMarketplaceItem(row: MarketplaceItemRow): MarketplaceItem {
  return {
    id: row.id,
    sellerId: row.seller_id,
    title: row.title,
    description: row.description,
    price: row.price,
    category: row.category,
    // The CHECK constraints of the table guarantee these values
    type: row.type as MarketplaceItemType,
    clothingSize: row.clothing_size as ClothingSize | null,
    shoeSize: row.shoe_size,
    photos: row.photos,
    status: row.status as MarketplaceItemStatus,
    createdAt: row.created_at,
  };
}

export function toMarketplaceItemForm(
  item: MarketplaceItem,
): MarketplaceItemForm {
  return {
    title: item.title,
    description: item.description ?? "",
    price: item.price,
    category: item.category,
    type: item.type,
    clothingSize: item.clothingSize,
    shoeSize: item.shoeSize,
    photos: item.photos.map((path) => ({ kind: "saved", path })),
  };
}
