import { supabase } from "@/lib/supabase";

import { ITEM_NOT_EDITABLE_ERROR } from "../saveErrors";
import { type MarketplaceItemStatus } from "../types";

export type ChangeMarketplaceItemStatusInput = {
  id: string;
  status: MarketplaceItemStatus;
};

// Marks one of the family's items as sold, or publishes it again. RLS hides a
// sold item from the search and from every other family.
export async function changeMarketplaceItemStatus({
  id,
  status,
}: ChangeMarketplaceItemStatusInput): Promise<void> {
  const { data, error } = await supabase
    .from("marketplace_items")
    .update({ status })
    .eq("id", id)
    .select("id");
  if (error) {
    throw new Error(error.message);
  }
  // RLS does not fail on someone else's item: it changes 0 rows
  if (data.length === 0) {
    throw new Error(ITEM_NOT_EDITABLE_ERROR);
  }
}
