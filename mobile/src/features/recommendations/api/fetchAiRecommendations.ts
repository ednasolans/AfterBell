import { tr } from "@/lib/i18n/i18n";
import { type Language } from "@/lib/i18n/language";
import { supabase } from "@/lib/supabase";

import {
  type AiRecommendation,
  type AiRecommendationsResult,
  RECOMMENDATION_SOURCES,
} from "../types";
import {
  DEFAULT_RECOMMENDATIONS_ERROR_KEY,
  readErrorCode,
  RECOMMENDATIONS_ERROR_KEYS,
  toRecommendationsPage,
  withProviderNames,
} from "./fetchRecommendations";

// Read mapper: the body of ai-recommendations -> app types. It has the same
// items as `recommendations`, plus the source and a reason for each one.
export function toAiRecommendationsResult(
  data: unknown,
): AiRecommendationsResult {
  const body = (data ?? {}) as {
    source?: unknown;
    activities?: { reason?: unknown }[];
  };
  const source = RECOMMENDATION_SOURCES.find((value) => value === body.source);
  if (!source) {
    throw new Error(tr(DEFAULT_RECOMMENDATIONS_ERROR_KEY));
  }
  const page = toRecommendationsPage(data);
  const recommendations: AiRecommendation[] = page.recommendations.map(
    (item, index) => {
      const reason = body.activities?.[index]?.reason;
      return {
        ...item,
        reason: typeof reason === "string" && reason !== "" ? reason : null,
      };
    },
  );
  return { status: page.status, source, recommendations };
}

// The recommendations of the logged-in customer reordered by the AI, with a
// reason each. The function answers with the order of the rules when the AI
// is off or fails, so the app shows a list either way. The locale is the
// language of the reasons.
export async function fetchAiRecommendations(
  profileId: string | null,
  locale: Language,
): Promise<AiRecommendationsResult> {
  const { data, error } = await supabase.functions.invoke(
    "ai-recommendations",
    { body: { profile_id: profileId, locale } },
  );
  if (error) {
    const code = await readErrorCode(error);
    throw new Error(
      tr(
        (code && RECOMMENDATIONS_ERROR_KEYS[code]) ||
          DEFAULT_RECOMMENDATIONS_ERROR_KEY,
      ),
    );
  }
  return withProviderNames(toAiRecommendationsResult(data));
}
