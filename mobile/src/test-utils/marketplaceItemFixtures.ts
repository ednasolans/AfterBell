import { type Tables } from "@/lib/database.types";
import {
  type MarketplaceItem,
  type MarketplaceItemForm,
} from "@/features/marketplace/types";

export const SELLER_ID = "seller-1";

export const MARKETPLACE_ITEM_ROW: Tables<"marketplace_items"> = {
  id: "item-1",
  seller_id: SELLER_ID,
  title: "Football shirt",
  description: null,
  price: 12,
  category: "football",
  type: "clothing",
  clothing_size: "8y",
  shoe_size: null,
  photos: [`${SELLER_ID}/photo-a.jpg`, `${SELLER_ID}/photo-b.jpg`],
  status: "published",
  created_at: "2026-12-01T10:00:00Z",
};

export const MARKETPLACE_ITEM: MarketplaceItem = {
  id: "item-1",
  sellerId: SELLER_ID,
  title: "Football shirt",
  description: null,
  price: 12,
  category: "football",
  type: "clothing",
  clothingSize: "8y",
  shoeSize: null,
  photos: [`${SELLER_ID}/photo-a.jpg`, `${SELLER_ID}/photo-b.jpg`],
  status: "published",
  createdAt: "2026-12-01T10:00:00Z",
};

export const VALID_MARKETPLACE_ITEM_FORM: MarketplaceItemForm = {
  title: "Football shirt",
  description: "",
  price: 12,
  category: "football",
  type: "clothing",
  clothingSize: "8y",
  shoeSize: null,
  photos: [
    { kind: "saved", path: `${SELLER_ID}/photo-a.jpg` },
    { kind: "new", uri: "file:///photo-c.jpg", mimeType: "image/jpeg" },
  ],
};
