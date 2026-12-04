import { type Language } from "@/lib/i18n/language";
import { supabase } from "@/lib/supabase";

export async function fetchProviderTranslation(
  providerId: string,
  source: string,
  locale: Language,
  signal?: AbortSignal,
): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<{
    source?: unknown;
    description?: unknown;
  }>("translate-provider-description", {
    body: { providerId, locale },
    signal,
  });

  if (error) throw error;

  // If the publication changed since the activity loaded, keep the visible copy.
  return data?.source === source && typeof data.description === "string"
    ? data.description.trim() || null
    : null;
}
