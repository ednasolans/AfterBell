import { LANGUAGE_PREFERENCE_KEY, type Language } from "@/lib/i18n/language";
import { supabase } from "@/lib/supabase";

export async function saveLanguage(language: Language): Promise<void> {
  const { error } = await supabase.auth.updateUser({
    data: { [LANGUAGE_PREFERENCE_KEY]: language },
  });
  if (error) throw new Error(error.message);
}
