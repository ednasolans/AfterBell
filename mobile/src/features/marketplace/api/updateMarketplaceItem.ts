import { currentUserId } from "@/lib/currentUserId";
import { supabase } from "@/lib/supabase";

import { ITEM_NOT_EDITABLE_ERROR } from "../saveErrors";
import { type MarketplaceItemForm } from "../types";
import { removePhotos, uploadNewPhotos } from "./photoStorage";
import { toMarketplaceItemInsert } from "./toMarketplaceItemInsert";

export type UpdateMarketplaceItemInput = {
  id: string;
  form: MarketplaceItemForm;
  // Paths saved in the item before this change, to delete the removed ones
  previousPhotos: string[];
};

export async function updateMarketplaceItem({
  id,
  form,
  previousPhotos,
}: UpdateMarketplaceItemInput): Promise<void> {
  const fields = toMarketplaceItemInsert(form);
  const sellerId = await currentUserId();
  const { paths, uploaded } = await uploadNewPhotos(sellerId, form.photos);

  const { data, error } = await supabase
    .from("marketplace_items")
    .update({ ...fields, photos: paths })
    .eq("id", id)
    .select("id");
  if (error) {
    await removePhotos(uploaded);
    throw new Error(error.message);
  }
  // RLS does not fail on someone else's item: it changes 0 rows
  if (data.length === 0) {
    await removePhotos(uploaded);
    throw new Error(ITEM_NOT_EDITABLE_ERROR);
  }
  // Only once the item no longer points to them
  await removePhotos(previousPhotos.filter((path) => !paths.includes(path)));
}
