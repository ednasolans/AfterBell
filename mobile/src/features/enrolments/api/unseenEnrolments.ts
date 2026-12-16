import { supabase } from "@/lib/supabase";

// How many accepted requests the family has not seen yet in its Enrolments
// tab (#260). The dot on Profile and on the tab shows while it is above 0.
export async function fetchUnseenEnrolmentsCount(): Promise<number> {
  const { data, error } = await supabase.rpc("unseen_enrolments_count");
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

// The family opened its Enrolments tab: every accepted request is now seen
export async function markEnrolmentsSeen(): Promise<void> {
  const { error } = await supabase.rpc("mark_enrolments_seen");
  if (error) {
    throw new Error(error.message);
  }
}
