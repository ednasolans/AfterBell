// Supabase implementations for remove-photo-background (#188).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { RateLimiter } from "./handler.ts";

/** The caller's account, from their access token. null: invalid session. */
export async function userIdFromToken(client: SupabaseClient, accessToken: string): Promise<string | null> {
  const { data, error } = await client.auth.getUser(accessToken);
  return error ? null : data.user?.id ?? null;
}

/** Rate limit, with the service role key: users cannot reset their own count. */
export class SupabaseBackgroundLimiter implements RateLimiter {
  constructor(
    private readonly admin: SupabaseClient,
    private readonly maxRequests: number,
    private readonly windowMinutes: number,
  ) {}

  async allow(userId: string): Promise<boolean> {
    const { data, error } = await this.admin.rpc("register_photo_background_request", {
      p_user_id: userId,
      p_max_requests: this.maxRequests,
      p_window_minutes: this.windowMinutes,
    });
    if (error) throw new Error(`rate limit failed: ${error.message}`);
    return data === true;
  }
}
