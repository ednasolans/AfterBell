import { supabase } from "@/lib/supabase";

// Creates an invitation to the family group of the logged-in customer and
// returns its token. The database keeps it for 7 days and lets it be used once.
export async function createFamilyInvitation(): Promise<string> {
  const { data, error } = await supabase.rpc("create_family_invitation");
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

// Moves the logged-in customer to the family group of the invitation
export async function acceptFamilyInvitation(token: string): Promise<void> {
  const { error } = await supabase.rpc("accept_family_invitation", {
    p_token: token,
  });
  if (error) {
    throw new Error(error.message);
  }
}

// The link that is shared. Messaging apps only turn http(s) addresses into
// links, so it opens the join-family Edge Function, which redirects to the
// join screen of the app (afterbell://join-family/<token>, or Expo Go).
export function familyInvitationLink(token: string): string {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (!base) {
    throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL");
  }
  return `${base.replace(/\/+$/, "")}/functions/v1/join-family?token=${encodeURIComponent(token)}`;
}
