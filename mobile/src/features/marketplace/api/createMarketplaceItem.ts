import { currentUserId } from "@/lib/currentUserId";
import { supabase } from "@/lib/supabase";

import { type MarketplaceItemForm } from "../types";
import { removePhotos, uploadNewPhotos } from "./photoStorage";
import { toMarketplaceItemInsert } from "./toMarketplaceItemInsert";

// Uploads the photos first: the row needs their paths. If the row fails, the
// photos just uploaded are deleted. Returns the id of the new item.
export async function createMarketplaceItem(
  form: MarketplaceItemForm,
): Promise<string> {
  // Before uploading anything: it throws if the form was not validated
  const fields = toMarketplaceItemInsert(form);
  const sellerId = await currentUserId();
  const { paths, uploaded } = await uploadNewPhotos(sellerId, form.photos);

  const { data, error } = await supabase
    .from("marketplace_items")
    .insert({ ...fields, photos: paths })
    .select("id")
    .single();
  if (error) {
    await removePhotos(uploaded);
    throw new Error(error.message);
  }
  return data.id;
}
