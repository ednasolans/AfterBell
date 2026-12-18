// Entry point of the notify-enrolment-accepted Edge Function (#260).
// The provider's app calls it after accepting an enrolment request: { requestId }.
// Local run: npx supabase functions serve notify-enrolment-accepted --env-file supabase/functions/.env
// Secrets: optional EXPO_ACCESS_TOKEN, only if "enhanced push security" is on in expo.dev.
// No LLM: the text is a fixed template in the language of the family's app.

import { createClient } from "npm:@supabase/supabase-js@2";
import { sendExpoPush } from "../_shared/expoPush.ts";
import { handleRequest } from "./handler.ts";
import { SupabaseAcceptedNotificationStore } from "./repository.ts";

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  // Client of the caller, only to know who is calling
  const client = createClient(
    url,
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
  );
  // Service role client, only for the claim and the tokens
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false },
  });
  const store = new SupabaseAcceptedNotificationStore(admin);

  return handleRequest(req, {
    getUserId: async () => {
      const { data, error } = await client.auth.getUser(token);
      return error ? null : data.user?.id ?? null;
    },
    claim: (requestId, providerId) => store.claim(requestId, providerId),
    send: (messages) => sendExpoPush(messages, Deno.env.get("EXPO_ACCESS_TOKEN") ?? null),
    removeTokens: (tokens) => store.removeTokens(tokens),
  });
});
