import { supabase } from "@/lib/supabase";

// Sends the family the push "Your request for X was accepted" (#260). The
// Edge Function checks that the caller is the provider of the activity and
// sends it only once, even if this is called again.
export async function notifyEnrolmentAccepted(
  requestId: string,
): Promise<void> {
  const { error } = await supabase.functions.invoke(
    "notify-enrolment-accepted",
    { body: { requestId } },
  );
  if (error) {
    throw new Error(error.message);
  }
}
