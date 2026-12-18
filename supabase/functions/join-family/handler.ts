// Logic of the join-family Edge Function (#251). Messaging apps only turn
// http(s) addresses into links, so the invitation that families share points
// here, and this function redirects the phone to the join screen of the app.
// It never reads the database: accept_family_invitation checks the token when
// the adult joins.

import { SECURITY_RESPONSE_HEADERS } from "../_shared/http.ts";

export type Deps = {
  // Where the app opens: afterbell:// in the native build, or
  // exp://<ip>:8081/--/ in Expo Go. Set in the secrets as APP_URL.
  appUrl: string | undefined;
};

// The tokens of create_family_invitation: 32 hexadecimal characters
const TOKEN = /^[0-9a-f]{32}$/;

// Only the two kinds of app links: nobody can use it to open another site
const APP_URL = /^(afterbell:\/\/|exp:\/\/[^/?#\s]+\/--\/)$/;

const LINK_RESPONSE_HEADERS = {
  ...SECURITY_RESPONSE_HEADERS,
  "Content-Type": "text/plain; charset=utf-8",
  // Invitation tokens must never be sent as referrers.
  "Referrer-Policy": "no-referrer",
};

function text(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: LINK_RESPONSE_HEADERS,
  });
}

export function handleRequest(req: Request, deps: Deps): Response {
  if (req.method !== "GET") {
    return text(405, "Method not allowed");
  }

  if (!deps.appUrl || !APP_URL.test(deps.appUrl)) {
    console.error("join-family: APP_URL is missing or not an app link");
    return text(500, "AfterBell could not be opened.");
  }

  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!TOKEN.test(token)) {
    return text(400, "This invitation link is not valid.");
  }

  return new Response("Opening AfterBell...", {
    status: 302,
    headers: {
      ...LINK_RESPONSE_HEADERS,
      Location: `${deps.appUrl}join-family/${token}`,
    },
  });
}
