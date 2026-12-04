import { supabase } from "@/lib/supabase";

// The top of the price slider: the highest price of the published items in
// whole euros, or null when nothing is published
export async function fetchMarketplaceMaxPrice(): Promise<number | null> {
  const { data, error } = await supabase.rpc("marketplace_max_price");
  if (error) {
    throw new Error(error.message);
  }
  return data ?? null;
}
