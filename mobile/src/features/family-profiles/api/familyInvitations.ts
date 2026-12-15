import * as Linking from "expo-linking";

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

// The link that opens the join screen: afterbell://join-family/<token> in the
// app, or exp://<ip>:8081/--/join-family/<token> in Expo Go
export function familyInvitationLink(token: string): string {
  return Linking.createURL(`join-family/${token}`);
}
