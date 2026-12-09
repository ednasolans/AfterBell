// Supabase implementations for notify-new-activity (#160).
 
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { NotificationText } from "../_shared/notification.ts";
import type {
  ActivityRepository,
  NotificationStore,
  PublishedActivity,
  Recipient,
  TextSource,
} from "./handler.ts";
 
interface ActivityRow {
  id: string;
  provider_id: string;
  address_id: string;
  status: string;
  title: string;
  category: string;
  target_age_ranges: string[];
}
 
/**
 * Reads the activity with the caller's session, never the secret key: RLS
 * shows drafts only to their provider, and the handler checks the owner.
 */
export class SupabaseActivityRepository implements ActivityRepository {
  constructor(private readonly client: SupabaseClient, private readonly accessToken: string) {}
 
  async getUserId(): Promise<string | null> {
    const { data, error } = await this.client.auth.getUser(this.accessToken);
    return error ? null : data.user?.id ?? null;
  }
 
  async getActivity(id: string): Promise<PublishedActivity | null> {
    const { data, error } = await this.client
      .from("activities")
      .select("id, provider_id, address_id, status, title, category, target_age_ranges")
      .eq("id", id)
      .maybeSingle<ActivityRow>();
    if (error) throw new Error(`activity query failed: ${error.message}`);
    if (!data) return null;
 
    const { data: address, error: addressError } = await this.client
      .from("addresses")
      .select("city")
      .eq("id", data.address_id)
      .maybeSingle<{ city: string }>();
    if (addressError) throw new Error(`address query failed: ${addressError.message}`);
 
    return {
      id: data.id,
      providerId: data.provider_id,
      status: data.status,
      title: data.title,
      category: data.category,
      city: address?.city ?? "",
      targetAgeRanges: data.target_age_ranges,
    };
  }
}
 
/** Recipients, log and tokens, with the secret key (backend only). */
export class SupabaseNotificationStore implements NotificationStore {
  constructor(private readonly admin: SupabaseClient) {}
 
  async recipients(activityId: string): Promise<Recipient[]> {
    const { data, error } = await this.admin.rpc("notification_recipients", { p_activity_id: activityId });
    if (error) throw new Error(`notification_recipients failed: ${error.message}`);
    return ((data ?? []) as { account_id: string; token: string; language: string | null }[]).map((row) => ({
      accountId: row.account_id,
      token: row.token,
      language: row.language,
    }));
  }
 
  async claim(activityId: string, accountIds: string[], text: NotificationText, source: TextSource): Promise<string[]> {
    const { data, error } = await this.admin.rpc("claim_notifications", {
      p_activity_id: activityId,
      p_account_ids: accountIds,
      p_title: text.title,
      p_body: text.body,
      p_source: source,
    });
    if (error) throw new Error(`claim_notifications failed: ${error.message}`);
    // A set of uuids comes as a list of values (or of rows, in older versions)
    return ((data ?? []) as unknown[]).map((row) =>
      typeof row === "string" ? row : (row as { claim_notifications: string }).claim_notifications
    );
  }
 
  async removeTokens(tokens: string[]): Promise<void> {
    const { error } = await this.admin.from("push_tokens").delete().in("token", tokens);
    if (error) throw new Error(`push token delete failed: ${error.message}`);
  }
}
 