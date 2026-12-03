import { createClient } from "npm:@supabase/supabase-js@2";
import { chatCompletion } from "../_shared/llm.ts";
import { handleRequest } from "./handler.ts";

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const caller = createClient(
    url,
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
    { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } },
  );
  const cache = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false },
  });

  return handleRequest(req, {
    isAuthenticated: async () => {
      if (!token) return false;
      const { data, error } = await caller.auth.getUser(token);
      return !error && Boolean(data.user);
    },
    readApprovedDescription: async (providerId) => {
      const { data, error } = await caller.rpc("public_approved_provider_profiles")
        .select("description").eq("provider_id", providerId).maybeSingle<{ description: string }>();
      if (error) throw error;
      return data?.description ?? null;
    },
    readTranslation: async ({ provider_id, source_hash, locale }) => {
      const { data, error } = await cache.from("content_translations").select("description")
        .match({ provider_id, source_hash, locale }).maybeSingle<{ description: string }>();
      if (error) throw error;
      return data?.description ?? null;
    },
    saveTranslation: async (key, description) => {
      const { error } = await cache.from("content_translations").upsert(
        { ...key, description },
        { onConflict: "provider_id,source_hash,locale", ignoreDuplicates: true },
      );
      if (error) throw error;
    },
    translate: async (messages) => {
      const baseUrl = Deno.env.get("LLM_BASE_URL");
      const apiKey = Deno.env.get("LLM_API_KEY");
      const model = Deno.env.get("LLM_MODEL");
      if (!baseUrl || !apiKey || !model) throw new Error("LLM not configured");
      return (await chatCompletion({ baseUrl, apiKey, model }, messages, fetch, 8_000)).content;
    },
  });
});
