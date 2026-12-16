// Entry point of the join-family Edge Function (#251).
// The phone opens it from a shared message, without a Supabase session
// (verify_jwt = false in config.toml): it only redirects to the app.
// Local run:
//   npx supabase functions serve join-family --env-file supabase/functions/.env
// Secrets: APP_URL, afterbell:// remotely (native build) or
// exp://<ip of the laptop>:8081/--/ locally (Expo Go).

import { handleRequest } from "./handler.ts";

Deno.serve((req) => handleRequest(req, { appUrl: Deno.env.get("APP_URL") }));
