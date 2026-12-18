export const SECURITY_RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export const EDGE_RESPONSE_HEADERS = {
  ...SECURITY_RESPONSE_HEADERS,
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: EDGE_RESPONSE_HEADERS });
}
