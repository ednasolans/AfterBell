// Entry point of the notify-new-activity Edge Function (#160).
// The provider's app calls it after publishing an activity: { activityId }.
// Local run: npx supabase functions serve notify-new-activity --env-file supabase/functions/.env
// Secrets: the same LLM_* as generate-profile, plus optional
//   NOTIFICATIONS_AI_ENABLED=false   uses the fixed template (no deploy needed)
//   EXPO_ACCESS_TOKEN                only if "enhanced push security" is on in expo.dev
 
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendExpoPush } from "../_shared/expoPush.ts";
import { chatCompletion, type LlmConfig, LlmError } from "../_shared/llm.ts";
import type { ChatMessage } from "../_shared/prompts.ts";
import { handleRequest } from "./handler.ts";
import { SupabaseActivityRepository, SupabaseNotificationStore } from "./repository.ts";
 
function llmConfigFromEnv(): LlmConfig {
  const baseUrl = Deno.env.get("LLM_BASE_URL");
  const model = Deno.env.get("LLM_MODEL");
  const apiKey = Deno.env.get("LLM_API_KEY");
  if (!baseUrl || !model || !apiKey) {
    // Caught by the handler like any LLM failure: the template is used
    throw new LlmError("http", "The AI service is not configured");
  }
  return { baseUrl, model, apiKey };
}
 
Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
 
  // Client acting as the caller, so RLS applies to the activity.
  const client = createClient(
    url,
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
  );
  // Service role client, only for the recipients, the log and the tokens.
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false },
  });
 
  return handleRequest(req, {
    repo: new SupabaseActivityRepository(client, token),
    store: new SupabaseNotificationStore(admin),
    llm: (messages: ChatMessage[], timeoutMs: number) =>
      chatCompletion(llmConfigFromEnv(), messages, fetch, timeoutMs),
    send: (messages) => sendExpoPush(messages, Deno.env.get("EXPO_ACCESS_TOKEN") ?? null),
    aiEnabled: Deno.env.get("NOTIFICATIONS_AI_ENABLED") !== "false",
  });
});
 