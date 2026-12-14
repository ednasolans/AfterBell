// Minimal client for a rembg HTTP server (#188): https://github.com/danielgatis/rembg
// The server is open source (MIT) and runs where we choose: the team's
// computer in development, a free Hugging Face Space for the demo.

export interface RembgConfig {
  baseUrl: string; // e.g. http://host.docker.internal:7000
  /** A model with an open licence: u2net (default) or birefnet-general. */
  model: string;
  /** Optional: sent as a Bearer token, e.g. for a private Hugging Face Space. */
  token?: string;
}

export type RembgErrorCode = "timeout" | "http" | "invalid_output";

export class RembgError extends Error {
  constructor(public readonly code: RembgErrorCode, message: string) {
    super(message);
    this.name = "RembgError";
  }
}

export const DEFAULT_REMBG_MODEL = "u2net";
export const REMBG_TIMEOUT_MS = 45_000;

/** Sends the photo to POST /api/remove and returns the PNG without background. */
export async function removeBackground(
  config: RembgConfig,
  photo: Uint8Array<ArrayBuffer>,
  mimeType: string,
  fetchFn: typeof fetch = fetch, // replaced by a fake in tests
  timeoutMs: number = REMBG_TIMEOUT_MS,
): Promise<Uint8Array> {
  const form = new FormData();
  form.append("file", new Blob([photo], { type: mimeType }), "photo");
  form.append("model", config.model);
  // Smoother edges, at almost no cost
  form.append("ppm", "true");

  let response: Response;
  try {
    response = await fetchFn(`${config.baseUrl.replace(/\/+$/, "")}/api/remove`, {
      method: "POST",
      headers: config.token ? { Authorization: `Bearer ${config.token}` } : {},
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "TimeoutError";
    throw new RembgError(isTimeout ? "timeout" : "http", isTimeout ? "rembg timed out" : "rembg request failed");
  }

  if (!response.ok) {
    await response.body?.cancel(); // never forward the server's error body
    throw new RembgError("http", `rembg returned HTTP ${response.status}`);
  }
  if (!(response.headers.get("Content-Type") ?? "").startsWith("image/png")) {
    await response.body?.cancel();
    throw new RembgError("invalid_output", "rembg did not return a PNG");
  }
  const image = new Uint8Array(await response.arrayBuffer());
  if (image.length === 0) {
    throw new RembgError("invalid_output", "rembg returned an empty image");
  }
  return image;
}
