import { i18n } from "@/lib/i18n/i18n";
import { resolveLanguage } from "@/lib/i18n/language";
import { supabase } from "@/lib/supabase";

import { GenerateProfileError } from "../generateProfileError";

// The function answers { error: { code, message } }; Supabase keeps the
// response in error.context
async function readErrorCode(error: unknown): Promise<string | undefined> {
  const context = (error as { context?: { json?: () => Promise<unknown> } })
    .context;
  if (typeof context?.json !== "function") {
    return undefined;
  }
  try {
    const body = (await context.json()) as { error?: { code?: string } };
    return body.error?.code;
  } catch {
    return undefined;
  }
}

// Asks the Edge Function to write a new draft. The LLM key never reaches the app.
export async function generateProfile(): Promise<void> {
  const locale = resolveLanguage(i18n.resolvedLanguage, []);
  const { error } = await supabase.functions.invoke("generate-profile", {
    body: { locale },
  });
  if (error) {
    throw new GenerateProfileError(await readErrorCode(error));
  }
}
