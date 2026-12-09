// Supabase implementations for generate-listing-from-photo (#187).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { CachedListing, ListingCache, ListingRepository, RateLimiter } from "./handler.ts";

/** With the caller's session, so RLS applies. */
export class SupabaseListingRepository implements ListingRepository {
  constructor(private readonly client: SupabaseClient, private readonly accessToken: string) {}

  async getUserId(): Promise<string | null> {
    const { data, error } = await this.client.auth.getUser(this.accessToken);
    return error ? null : data.user?.id ?? null;
  }

  async getCategories(): Promise<string[]> {
    const { data, error } = await this.client.from("categories").select("name").order("name");
    if (error) throw new Error(`categories query failed: ${error.message}`);
    return (data ?? []).map((row: { name: string }) => row.name);
  }
}

/**
 * Cache and rate limit, with the service role key. Only these two tables use
 * it: a user who could write the shared cache could show fake data to others.
 */
export class SupabaseListingStore implements ListingCache, RateLimiter {
  constructor(
    private readonly admin: SupabaseClient,
    private readonly maxRequests: number,
    private readonly windowMinutes: number,
  ) {}

  async get(key: string): Promise<CachedListing | null> {
    const { data, error } = await this.admin
      .from("listing_ai_cache")
      .select("result")
      .eq("cache_key", key)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle<{ result: CachedListing }>();
    if (error) throw new Error(`cache read failed: ${error.message}`);
    return data?.result ?? null;
  }

  async set(key: string, value: CachedListing, expiresAt: Date): Promise<void> {
    const { error } = await this.admin
      .from("listing_ai_cache")
      .upsert(
        { cache_key: key, result: value, created_at: new Date().toISOString(), expires_at: expiresAt.toISOString() },
        { onConflict: "cache_key" },
      );
    if (error) throw new Error(`cache write failed: ${error.message}`);
  }

  async allow(userId: string): Promise<boolean> {
    const { data, error } = await this.admin.rpc("register_listing_ai_request", {
      p_user_id: userId,
      p_max_requests: this.maxRequests,
      p_window_minutes: this.windowMinutes,
    });
    if (error) throw new Error(`rate limit failed: ${error.message}`);
    return data === true;
  }
}