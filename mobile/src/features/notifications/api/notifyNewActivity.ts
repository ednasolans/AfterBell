import { supabase } from "@/lib/supabase";

// Tells the families interested in the category that the activity was just
// published (#160). The Edge Function checks that the caller is its provider.
export async function notifyNewActivity(activityId: string): Promise<void> {
  const { error } = await supabase.functions.invoke("notify-new-activity", {
    body: { activityId },
  });
  if (error) {
    throw new Error(error.message);
  }
}
