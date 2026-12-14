import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { resolveLanguage } from "@/lib/i18n/language";
import { recommendationKeys } from "@/lib/recommendationKeys";

import { fetchAiRecommendations } from "../api/fetchAiRecommendations";

// Short, like the rule-based list: asking again is cheap because the Edge
// Function answers from its own cache (6 h) without calling the AI
export const AI_RECOMMENDATIONS_STALE_MS = 5 * 60_000;

// The recommendations of the active profile reordered by the AI. One list: the
// function does not paginate. `enabled` is false until the profile is known.
export function useAiRecommendations(profileId: string | null, enabled = true) {
  const { i18n } = useTranslation();
  const locale = resolveLanguage(i18n.resolvedLanguage, []);

  return useQuery({
    queryKey: recommendationKeys.ai(profileId, locale),
    queryFn: () => fetchAiRecommendations(profileId, locale),
    staleTime: AI_RECOMMENDATIONS_STALE_MS,
    enabled,
  });
}
