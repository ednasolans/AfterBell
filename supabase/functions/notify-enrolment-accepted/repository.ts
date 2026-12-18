// Supabase implementation for notify-enrolment-accepted (#260), with the
// secret key (backend only).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { AcceptedRecipient } from "./handler.ts";

interface ClaimRow {
  token: string;
  language: string | null;
  activity_title: string;
}

export class SupabaseAcceptedNotificationStore {
  constructor(private readonly admin: SupabaseClient) {}

  async claim(requestId: string, providerId: string): Promise<AcceptedRecipient[]> {
    const { data, error } = await this.admin.rpc("claim_enrolment_acceptance_notification", {
      p_request_id: requestId,
      p_provider_id: providerId,
    });
    if (error) throw new Error(`claim_enrolment_acceptance_notification failed: ${error.message}`);
    return ((data ?? []) as ClaimRow[]).map((row) => ({
      token: row.token,
      language: row.language,
      activityTitle: row.activity_title,
    }));
  }

  async removeTokens(tokens: string[]): Promise<void> {
    const { error } = await this.admin.from("push_tokens").delete().in("token", tokens);
    if (error) throw new Error(`push token delete failed: ${error.message}`);
  }
}
