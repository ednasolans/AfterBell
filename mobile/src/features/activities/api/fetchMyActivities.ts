import { tr } from "@/lib/i18n/i18n";
import { supabase } from "@/lib/supabase";
import { type Activity, toActivity } from "@/lib/activity";

// Activities of the logged-in provider, newest first.
// RLS also returns the published activities of other providers, so we filter here.
export async function fetchMyActivities(): Promise<Activity[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error(tr("signInToViewActivities"));
  }

  const { data, error } = await supabase
    .from("activities")
    .select("*")
    .eq("provider_id", user.id)
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return data.map(toActivity);
}
