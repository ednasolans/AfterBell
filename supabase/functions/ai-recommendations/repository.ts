// Supabase implementations for ai-recommendations (#190).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  type ActivitySignal,
  ageBracket,
  type EnrolmentSignal,
  type FamilySignals,
  MAX_ENROLMENTS,
  MAX_FAVOURITES,
  MAX_SEARCHED_CATEGORIES,
  type ProfileSignal,
} from "../_shared/aiRecommendations.ts";
import {
  type ActivityRow,
  fetchActivitiesByIds,
  NotACustomerError,
  recommendActivities,
  type RecommendOutcome,
} from "../_shared/recommendationCandidates.ts";
import {
  type AiRecommendationsRepository,
  type CachedRecommendations,
  HttpError,
  type RateLimiter,
  type RecommendationsCache,
} from "./handler.ts";

/** The columns of the activity that a favourite or an enrolment needs. */
interface ActivityEmbed {
  title: string;
  category: string;
  target_age_ranges: string[];
}

const ACTIVITY_COLUMNS = "activity:activities(title, category, target_age_ranges)";

/**
 * Runs everything with the caller's session, never the service role key:
 * RLS gives a customer only the data of their own family.
 */
export class SupabaseAiRecommendationsRepository implements AiRecommendationsRepository {
  constructor(private readonly client: SupabaseClient, private readonly accessToken: string) {}

  async getUserId(): Promise<string | null> {
    const { data, error } = await this.client.auth.getUser(this.accessToken);
    return error ? null : data.user?.id ?? null;
  }

  async recommend(limit: number, profileId: string | null): Promise<RecommendOutcome> {
    try {
      return await recommendActivities(this.client, limit, 0, profileId);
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

  /**
   * What the family likes: the age bracket and interests of its profiles, the
   * categories searched, and the latest favourites and enrolments. The date of
   * birth never leaves this function: only the bracket does.
   */
  async getSignals(userId: string): Promise<FamilySignals> {
    const [profiles, favourites, enrolments, searchedCategories] = await Promise.all([
      this.readProfiles(),
      this.readFavourites(),
      this.readEnrolments(userId),
      this.readSearchedCategories(),
    ]);
    return { profiles, searchedCategories, favourites, enrolments };
  }

  private async readProfiles(): Promise<ProfileSignal[]> {
    const { data, error } = await this.client
      .from("family_profiles")
      .select("id, date_of_birth, interests")
      .order("created_at");
    if (error) throw new Error(`family profiles query failed: ${error.message}`);
    const today = new Date();
    const rows = (data ?? []) as { id: string; date_of_birth: string | null; interests: string[] }[];
    return rows.flatMap((row) => {
      const ageRange = row.date_of_birth ? ageBracket(row.date_of_birth, today) : null;
      return ageRange === null ? [] : [{ id: row.id, ageRange, interests: row.interests }];
    });
  }

  private async readFavourites(): Promise<ActivitySignal[]> {
    const { data, error } = await this.client
      .from("favourites")
      .select(`activity_id, family_profile_id, created_at, ${ACTIVITY_COLUMNS}`)
      .order("created_at", { ascending: false })
      .limit(MAX_FAVOURITES);
    if (error) throw new Error(`favourites query failed: ${error.message}`);
    const rows = (data ?? []) as unknown as {
      activity_id: string;
      family_profile_id: string;
      activity: ActivityEmbed | null;
    }[];
    return rows.flatMap((row) => (row.activity ? [toActivitySignal(row, row.activity)] : []));
  }

  private async readEnrolments(userId: string): Promise<EnrolmentSignal[]> {
    // customer_id is not security (RLS already is): it keeps a provider's own rows out
    const { data, error } = await this.client
      .from("enrolment_requests")
      .select(`activity_id, family_profile_id, status, created_at, ${ACTIVITY_COLUMNS}`)
      .eq("customer_id", userId)
      .in("status", ["pending", "accepted"])
      .order("created_at", { ascending: false })
      .limit(MAX_ENROLMENTS);
    if (error) throw new Error(`enrolments query failed: ${error.message}`);
    const rows = (data ?? []) as unknown as {
      activity_id: string;
      family_profile_id: string;
      status: "pending" | "accepted";
      activity: ActivityEmbed | null;
    }[];
    return rows.flatMap((row) => (row.activity ? [{ ...toActivitySignal(row, row.activity), status: row.status }] : []));
  }

  private async readSearchedCategories(): Promise<string[]> {
    const { data, error } = await this.client
      .from("search_interests")
      .select("category")
      .order("last_searched_at", { ascending: false })
      .limit(MAX_SEARCHED_CATEGORIES);
    if (error) throw new Error(`search interests query failed: ${error.message}`);
    return ((data ?? []) as { category: string }[]).map((row) => row.category);
  }
}

function toActivitySignal(
  row: { activity_id: string; family_profile_id: string },
  activity: ActivityEmbed,
): ActivitySignal {
  return {
    activityId: row.activity_id,
    familyProfileId: row.family_profile_id,
    title: activity.title,
    category: activity.category,
    targetAgeRanges: activity.target_age_ranges,
  };
}

/**
 * Cache and rate limit, with the service role key. Only these two tables use
 * it: a user who could write the cache could show fake reasons to a family.
 */
export class SupabaseAiRecommendationsStore implements RecommendationsCache, RateLimiter {
  constructor(
    private readonly admin: SupabaseClient,
    private readonly maxRequests: number,
    private readonly windowMinutes: number,
  ) {}

  async get(key: string, userId: string): Promise<CachedRecommendations | null> {
    const { data, error } = await this.admin
      .from("ai_recommendation_cache")
      .select("result")
      .eq("cache_key", key)
      .eq("user_id", userId)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle<{ result: CachedRecommendations }>();
    if (error) throw new Error(`cache read failed: ${error.message}`);
    return data?.result ?? null;
  }

  async set(key: string, userId: string, value: CachedRecommendations, expiresAt: Date): Promise<void> {
    const { error } = await this.admin
      .from("ai_recommendation_cache")
      .upsert(
        {
          cache_key: key,
          user_id: userId,
          result: value,
          created_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        },
        { onConflict: "cache_key" },
      );
    if (error) throw new Error(`cache write failed: ${error.message}`);
  }

  async allow(userId: string): Promise<boolean> {
    const { data, error } = await this.admin.rpc("register_ai_recommendation_request", {
      p_user_id: userId,
      p_max_requests: this.maxRequests,
      p_window_minutes: this.windowMinutes,
    });
    if (error) throw new Error(`rate limit failed: ${error.message}`);
    return data === true;
  }
}
