import { currentUserId } from "@/lib/currentUserId";
import { supabase } from "@/lib/supabase";

import { type MarketplaceItem } from "../types";
import { toMarketplaceItem } from "./toMarketplaceItem";

// Items of the logged-in family: published ones first, then the sold ones,
// newest first in each group. RLS also returns the published items of other
// families, so we filter here.
export async function fetchMyMarketplaceItems(): Promise<MarketplaceItem[]> {
  const sellerId = await currentUserId();
  const { data, error } = await supabase
    .from("marketplace_items")
    .select("*")
    .eq("seller_id", sellerId)
    // "published" sorts before "sold"
    .order("status", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return data.map(toMarketplaceItem);
}
