import { supabase } from "@/lib/supabase";

// Saves a category the customer searched for (#159), for the notifications of
// new activities (C1) and the AI recommendations (C6.1). Only the category is
// stored: never the search text, the city or a family profile.
export async function saveSearchInterest(category: string): Promise<void> {
  const { error } = await supabase.rpc("save_search_interest", {
    p_category: category,
  });
  if (error) {
    throw new Error(error.message);
  }
}