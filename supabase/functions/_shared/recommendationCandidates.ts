// The rule-based candidates of a customer, shared by `recommendations` (#107)
// and `ai-recommendations` (#190). Functions never import each other, so the
// code both need lives here: calling recommend_activities(), reading the
// activities and joining them in the order of the rows. Everything runs with
// the caller's session (never the service role key), so RLS applies.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

// SQLSTATE of recommendations_not_a_customer
const INSUFFICIENT_PRIVILEGE = "42501";

// The errors of recommend_activities() that mean "the customer must add data"
const MISSING_DATA = {
  recommendations_no_city: "NO_CITY",
  recommendations_no_profiles: "NO_PROFILES",
  recommendations_incomplete_profiles: "INCOMPLETE_PROFILES",
} as const;

export type MissingDataStatus = (typeof MISSING_DATA)[keyof typeof MISSING_DATA];

export interface MatchedProfile {
  id: string;
  first_name: string;
}

/** A row of recommend_activities(). */
export interface RecommendationRow {
  activity_id: string;
  matched_profiles: MatchedProfile[];
  matched_count: number;
  distance_meters: number | null;
  /** Its schedule overlaps an active enrolment of the family (#264): it comes last. */
  schedule_conflict: boolean;
}

/** An activity as the other customer endpoints return it: a row of `activities`. */
export type ActivityRow = {
  id: string;
  title?: string | null;
  category?: string | null;
  type?: string | null;
  price_period?: string | null;
} & Record<string, unknown>;

/** Classifies request errors for the recommendation endpoints' metrics. */
export function recommendationErrorOutcome(status: number): "forbidden" | "unauthorized" | "invalid_request" {
  if (status === 403) return "forbidden";
  if (status === 401) return "unauthorized";
  return "invalid_request";
}

/** What recommend_activities() answered: rows, or the data the customer lacks. */
export type RecommendOutcome =
  | { kind: "rows"; rows: RecommendationRow[] }
  | { kind: "missing"; status: MissingDataStatus };

/** A recommendation with its activity. */
export interface RecommendationItem {
  activity: ActivityRow;
  matched_profiles: MatchedProfile[];
  matched_count: number;
  distance_meters: number | null;
  schedule_conflict: boolean;
}

/** The account is not a customer (it has no family group). */
export class NotACustomerError extends Error {
  constructor() {
    super("Only customers have recommendations");
    this.name = "NotACustomerError";
  }
}

/**
 * Calls recommend_activities(). profileId (the profile the customer is
 * exploring for) goes first among the activities that fit as many profiles;
 * null keeps the plain order. Throws NotACustomerError for a provider.
 */
export async function recommendActivities(
  client: SupabaseClient,
  limit: number,
  offset: number,
  profileId: string | null,
): Promise<RecommendOutcome> {
  const { data, error } = await client.rpc("recommend_activities", {
    p_limit: limit,
    p_offset: offset,
    p_profile_id: profileId,
  });
  if (error?.code === INSUFFICIENT_PRIVILEGE) throw new NotACustomerError();
  const status = error ? MISSING_DATA[error.message as keyof typeof MISSING_DATA] : undefined;
  if (status) return { kind: "missing", status };
  if (error) throw new Error(`recommend_activities failed: ${error.message}`);
  return { kind: "rows", rows: (data ?? []) as RecommendationRow[] };
}

export async function fetchActivitiesByIds(client: SupabaseClient, ids: string[]): Promise<ActivityRow[]> {
  const { data, error } = await client.from("activities").select("*").in("id", ids);
  if (error) throw new Error(`activities query failed: ${error.message}`);
  return (data ?? []) as ActivityRow[];
}

/** Joins the activities with the rows, in the order of the rows. */
export function joinActivities(rows: RecommendationRow[], activities: ActivityRow[]): RecommendationItem[] {
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  return rows.flatMap((row) => {
    const activity = byId.get(row.activity_id);
    // RLS could hide an activity between the two queries: it is skipped
    if (!activity) return [];
    return [{
      activity,
      matched_profiles: row.matched_profiles,
      matched_count: row.matched_count,
      distance_meters: row.distance_meters,
      schedule_conflict: row.schedule_conflict,
    }];
  });
}
