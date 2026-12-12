// Entry point of the remove-photo-background Edge Function (#188).
// Local run: npx supabase functions serve --env-file supabase/functions/.env
// Secrets:
//   REMBG_URL=http://host.docker.internal:7000   the rembg server ("rembg s --port 7000")
//   REMBG_MODEL=u2net                            optional, a model with an open licence
//   REMBG_TOKEN=...                              optional, e.g. for a private Hugging Face Space
//   PHOTO_BACKGROUND_ENABLED=false               turns the feature off (no deploy needed)
//   PHOTO_BACKGROUND_MAX_REQUESTS=20             photos per user and window
//   PHOTO_BACKGROUND_WINDOW_MINUTES=60

import { createClient } from "npm:@supabase/supabase-js@2";
import { DEFAULT_REMBG_MODEL, removeBackground, type RembgConfig, RembgError } from "../_shared/rembg.ts";
import { handleRequest } from "./handler.ts";
import { SupabaseBackgroundLimiter, userIdFromToken } from "./repository.ts";

// Read on each call: without REMBG_URL the feature is UNAVAILABLE, not a crash
function rembgConfigFromEnv(): RembgConfig {
  const baseUrl = Deno.env.get("REMBG_URL");
  if (!baseUrl) throw new RembgError("http", "REMBG_URL is not configured");
  return {
    baseUrl,
    model: Deno.env.get("REMBG_MODEL") || DEFAULT_REMBG_MODEL,
    token: Deno.env.get("REMBG_TOKEN") || undefined,
  };
}

function positiveIntFromEnv(name: string, fallback: number): number {
  const value = Number(Deno.env.get(name));
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  const client = createClient(
    url,
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
  );
  // Service role client, only for the rate limit
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false },
  });

  return handleRequest(req, {
    getUserId: () => userIdFromToken(client, token),
    limiter: new SupabaseBackgroundLimiter(
      admin,
      positiveIntFromEnv("PHOTO_BACKGROUND_MAX_REQUESTS", 20),
      positiveIntFromEnv("PHOTO_BACKGROUND_WINDOW_MINUTES", 60),
    ),
    removeBackground: (photo, mimeType) => removeBackground(rembgConfigFromEnv(), photo, mimeType),
    enabled: Deno.env.get("PHOTO_BACKGROUND_ENABLED") !== "false",
  });
});
