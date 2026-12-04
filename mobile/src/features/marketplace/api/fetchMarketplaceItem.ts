import { supabase } from "@/lib/supabase";

import { type MarketplaceItem } from "../types";
import { toMarketplaceItem } from "./toMarketplaceItem";

export async function fetchMarketplaceItem(
  id: string,
): Promise<MarketplaceItem> {
  const { data, error } = await supabase
    .from("marketplace_items")
    .select("*")
    .eq("id", id)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return toMarketplaceItem(data);
}
