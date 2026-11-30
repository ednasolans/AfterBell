// Supabase implementation of ProfileRepository (#30).
// It uses the caller's session, never the service role key,
// so every query is also filtered by the RLS policies.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { TEMPORARY_ACTIVITIES_MAX } from "../_shared/labels.ts";
import type {
  GeneratedProfile,
  SheetForPrompt,
  TemporaryActivityForPrompt,
} from "../_shared/types.ts";
import type {
  ExistingProfile,
  GeneratedStatus,
  ProfileRepository,
  SavedProfile,
} from "./handler.ts";

// Only the fields the LLM may see. Contact data is never read.
const SHEET_FIELDS =
  "name, provider_type, activity_types, facilities, description, addresses!technical_sheets_address_fkey(city)";

// Activity types with start and end dates that the profile can mention.
export const DATED_ACTIVITY_TYPES = ["temporary", "event"];

interface SheetRow {
  name: string;
  provider_type: string;
  activity_types: string[];
  facilities: string[];
  description: string | null;
  addresses: { city: string } | null;
}

export class SupabaseProfileRepository implements ProfileRepository {
  constructor(private readonly client: SupabaseClient, private readonly accessToken: string) {}

  async getUserId(): Promise<string | null> {
    const { data, error } = await this.client.auth.getUser(this.accessToken);
    return error ? null : data.user?.id ?? null;
  }

  async isCompany(): Promise<boolean> {
    const { data, error } = await this.client.rpc("is_company");
    if (error) throw new Error(`is_company failed: ${error.message}`);
    return data === true;
  }

  async getSheet(userId: string): Promise<SheetForPrompt | null> {
    // One sheet per provider is expected; the newest one is used just in case.
    const { data, error } = await this.client
      .from("technical_sheets")
      .select(SHEET_FIELDS)
      .eq("provider_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<SheetRow>();
    if (error) throw new Error(`technical_sheets query failed: ${error.message}`);
    if (!data?.addresses) return null;

    return {
      name: data.name,
      provider_type: data.provider_type,
      activity_types: data.activity_types,
      facilities: data.facilities,
      description: data.description,
      city: data.addresses.city,
      temporary_activities: await this.getTemporaryActivities(userId),
    };
  }

  // The profile is public, so drafts stay out, and finished activities would make it out of date. The first ones to start go first.
  // Activities with fixed dates: temporary activities and events (#193).
  private async getTemporaryActivities(userId: string): Promise<TemporaryActivityForPrompt[]> {
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await this.client
      .from("activities")
      .select("title, start_date, end_date")
      .eq("provider_id", userId)
      .in("type", DATED_ACTIVITY_TYPES)
      .eq("status", "published")
      .gte("end_date", today)
      .order("start_date", { ascending: true })
      .limit(TEMPORARY_ACTIVITIES_MAX);
    if (error) throw new Error(`activities query failed: ${error.message}`);
    return data ?? [];
  }

  async getProfile(userId: string): Promise<ExistingProfile | null> {
    const { data, error } = await this.client
      .from("provider_profiles")
      .select("status, generated_at")
      .eq("provider_id", userId)
      .maybeSingle<{ status: string; generated_at: string }>();
    if (error) throw new Error(`provider_profiles query failed: ${error.message}`);
    return data ? { status: data.status, generatedAt: new Date(data.generated_at) } : null;
  }

  async saveProfile(
    userId: string,
    profile: GeneratedProfile,
    model: string,
    status: GeneratedStatus,
  ): Promise<SavedProfile> {
    // provider_id is not sent: the column defaults to auth.uid().
    const values = {
      headline: profile.headline,
      description: profile.description,
      status,
      model,
      generated_at: new Date().toISOString(),
    };
    // A first profile or a draft is inserted or overwritten. A profile that was
    // approved is updated instead: the INSERT policy only accepts drafts, and
    // the database keeps the approved copy until the new text is approved.
    const table = this.client.from("provider_profiles");
    const query = status === "draft"
      ? table.upsert(values, { onConflict: "provider_id" })
      : table.update(values).eq("provider_id", userId);
    const { data, error } = await query
      .select("headline, description, status, model, generated_at")
      .single<SavedProfile>();
    if (error) throw new Error(`saving the profile failed: ${error.message}`);
    return data;
  }
}