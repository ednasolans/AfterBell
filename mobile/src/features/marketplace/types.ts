import { type TranslationKey } from "@/lib/i18n/i18n";

export const MARKETPLACE_ITEM_TYPES = [
  "clothing",
  "footwear",
  "instrument",
  "books",
  "accessories",
  "equipment",
] as const;
export type MarketplaceItemType = (typeof MARKETPLACE_ITEM_TYPES)[number];
export const MARKETPLACE_ITEM_TYPE_LABEL_KEYS: Record<
  MarketplaceItemType,
  TranslationKey
> = {
  clothing: "itemTypeClothing",
  footwear: "itemTypeFootwear",
  instrument: "itemTypeInstrument",
  books: "itemTypeBooks",
  accessories: "itemTypeAccessories",
  equipment: "itemTypeEquipment",
};

// Children by age, adults by letter
export const CLOTHING_SIZES = [
  "2y",
  "4y",
  "6y",
  "8y",
  "10y",
  "12y",
  "14y",
  "16y",
  "xs",
  "s",
  "m",
  "l",
  "xl",
  "xxl",
] as const;
export type ClothingSize = (typeof CLOTHING_SIZES)[number];
export const MARKETPLACE_ITEM_STATUSES = ["published", "sold"] as const;
export type MarketplaceItemStatus = (typeof MARKETPLACE_ITEM_STATUSES)[number];
export const MARKETPLACE_ITEM_STATUS_LABEL_KEYS: Record<
  MarketplaceItemStatus,
  TranslationKey
> = { published: "published", sold: "itemSold" };

// The only formats the bucket marketplace-photos accepts
export const PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number];

// A photo already in the bucket, identified by its path
export type SavedPhoto = { kind: "saved"; path: string };
// A photo picked on the phone, not uploaded yet
export type NewPhoto = { kind: "new"; uri: string; mimeType: PhotoMimeType };
export type ItemPhoto = SavedPhoto | NewPhoto;

// What the user fills in: null means "not chosen yet"
export interface MarketplaceItemForm {
  title: string;
  description: string;
  price: number | null;
  category: string | null;
  type: MarketplaceItemType | null;
  clothingSize: ClothingSize | null;
  shoeSize: number | null;
  // The first one is the cover
  photos: ItemPhoto[];
}

export const EMPTY_MARKETPLACE_ITEM_FORM: MarketplaceItemForm = {
  title: "",
  description: "",
  price: null,
  category: null,
  type: null,
  clothingSize: null,
  shoeSize: null,
  photos: [],
};

// A saved item, as the app uses it after reading it from the database
export interface MarketplaceItem {
  id: string;
  sellerId: string;
  title: string;
  description: string | null;
  price: number;
  category: string;
  type: MarketplaceItemType;
  clothingSize: ClothingSize | null;
  shoeSize: number | null;
  // Paths in the bucket marketplace-photos
  photos: string[];
  status: MarketplaceItemStatus;
  createdAt: string;
}

// An item as the detail screen shows it
export interface MarketplaceItemDetailData {
  item: MarketplaceItem;
  // The logged-in family sells it: it can edit it and cannot contact itself
  isMine: boolean;
}

// Filters of the marketplace search (search_marketplace_items). null (or an
// empty list of categories) means the filter is not applied.
export interface MarketplaceFilters {
  // Names of the category catalogue (the same sports as activities)
  categories: string[];
  type: MarketplaceItemType | null;
  // Only with type "clothing"
  clothingSize: ClothingSize | null;
  // Only with type "footwear"
  shoeSize: number | null;
  // Limits included. null: no limit (the slider is at that end)
  priceMin: number | null;
  priceMax: number | null;
}

export const NO_MARKETPLACE_FILTERS: MarketplaceFilters = {
  categories: [],
  type: null,
  clothingSize: null,
  shoeSize: null,
  priceMin: null,
  priceMax: null,
};
