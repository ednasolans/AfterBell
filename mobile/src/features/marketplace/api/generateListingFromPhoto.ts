import { type Language } from "@/lib/i18n/language";
import { base64FromDataUri } from "@/lib/photoData";
import { type NewPhoto } from "@/lib/photos";
import { supabase } from "@/lib/supabase";

import {
  MARKETPLACE_ITEM_TYPES,
  type MarketplaceItemType,
} from "../types";

// What the AI proposes for the sale form (#187). It never saves anything.
export type ListingSuggestion = {
  title: string;
  description: string;
  type: MarketplaceItemType | null;
  category: string | null;
};

export type ListingResult =
  | { status: "READY"; listing: ListingSuggestion }
  | { status: "NOT_RECOGNISED" | "RATE_LIMITED" | "UNAVAILABLE" };

const STATUSES_WITHOUT_LISTING = [
  "NOT_RECOGNISED",
  "RATE_LIMITED",
  "UNAVAILABLE",
] as const;

function isItemType(value: unknown): value is MarketplaceItemType {
  return (MARKETPLACE_ITEM_TYPES as readonly unknown[]).includes(value);
}

function toSuggestion(value: unknown): ListingSuggestion | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { title, description, type, category } = value as Record<string, unknown>;
  if (typeof title !== "string" || typeof description !== "string") {
    return null;
  }
  return {
    title,
    description,
    type: isItemType(type) ? type : null,
    category: typeof category === "string" ? category : null,
  };
}

// Anything the app does not understand is UNAVAILABLE: the form stays empty
export function toListingResult(data: unknown): ListingResult {
  const body = (data ?? {}) as { status?: unknown; listing?: unknown };
  const listing = toSuggestion(body.listing);
  if (body.status === "READY" && listing) {
    return { status: "READY", listing };
  }
  const status = STATUSES_WITHOUT_LISTING.find((value) => value === body.status);
  return { status: status ?? "UNAVAILABLE" };
}

const CHUNK_BYTES = 0x8000;

// React Native cannot read a local file as base64 without a native library:
// read its bytes and encode them in chunks. A photo without background (#188)
// is already base64.
export async function readAsBase64(uri: string): Promise<string> {
  const base64 = base64FromDataUri(uri);
  if (base64 !== null) {
    return base64;
  }
  const buffer = await fetch(uri).then((response) => response.arrayBuffer());
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES));
  }
  return btoa(binary);
}

// Sends the photo to the Edge Function, which keeps the LLM key. A failure
// is UNAVAILABLE: the seller fills in the form by hand.
export async function generateListingFromPhoto(
  photo: NewPhoto,
  locale: Language,
): Promise<ListingResult> {
  const image = await readAsBase64(photo.uri);
  const { data, error } = await supabase.functions.invoke(
    "generate-listing-from-photo",
    { body: { image, mimeType: photo.mimeType, locale } },
  );
  if (error) {
    return { status: "UNAVAILABLE" };
  }
  return toListingResult(data);
}