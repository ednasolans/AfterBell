import { currentUserId } from "@/lib/currentUserId";
import { supabase } from "@/lib/supabase";

import { type MarketplaceItemDetailData } from "../types";
import { toMarketplaceItem } from "./toMarketplaceItem";

// The item and whether the logged-in family sells it. null when it cannot be
// read: it was deleted, or it was sold and the user is not its seller (RLS)
export async function fetchMarketplaceItemDetail(
  id: string,
): Promise<MarketplaceItemDetailData | null> {
  const userId = await currentUserId();
  const { data, error } = await supabase
    .from("marketplace_items")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    return null;
  }
  return { item: toMarketplaceItem(data), isMine: data.seller_id === userId };
}
