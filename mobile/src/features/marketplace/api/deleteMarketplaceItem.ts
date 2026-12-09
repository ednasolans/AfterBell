import { supabase } from "@/lib/supabase";

import { removePhotos } from "./photoStorage";

// Deleting the row does not delete its files, so the photos are removed after
// it. Their paths come from the deleted row, not from the screen, so they are
// the ones saved at that moment.
export async function deleteMarketplaceItem(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("marketplace_items")
    .delete()
    .eq("id", id)
    .select("photos");
  if (error) {
    throw new Error(error.message);
  }
  // RLS does not fail on someone else's item: it deletes 0 rows
  const [deleted] = data;
  if (!deleted) {
    throw new Error("The item does not exist or you cannot delete it");
  }
  // Best effort: see removePhotos
  await removePhotos(deleted.photos);
}
