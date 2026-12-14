// Supabase implementation for recommendations (#107).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  type ActivityRow,
  fetchActivitiesByIds,
  NotACustomerError,
  recommendActivities,
  type RecommendOutcome,
} from "../_shared/recommendationCandidates.ts";
import { HttpError, type RecommendationsRepository } from "./handler.ts";

/**
 * Runs everything with the caller's session, never the service role key:
 * recommend_activities() always uses the family of the logged-in account and
 * RLS applies to the activities.
 */
export class SupabaseRecommendationsRepository implements RecommendationsRepository {
  constructor(private readonly client: SupabaseClient, private readonly accessToken: string) {}

  async getUserId(): Promise<string | null> {
    const { data, error } = await this.client.auth.getUser(this.accessToken);
    return error ? null : data.user?.id ?? null;
  }

  async recommend(limit: number, offset: number, profileId: string | null): Promise<RecommendOutcome> {
    try {
      return await recommendActivities(this.client, limit, offset, profileId);
    } catch (err) {
      if (err instanceof NotACustomerError) {
        throw new HttpError(403, "forbidden", "Only customers have recommendations");
      }
      throw err;
    }
  }

  fetchActivities(ids: string[]): Promise<ActivityRow[]> {
    return fetchActivitiesByIds(this.client, ids);
  }
}
