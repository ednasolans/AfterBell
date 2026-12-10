import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { removeBackground, RembgError } from "../_shared/rembg.ts";

const config = { baseUrl: "http://rembg.test/", model: "u2net" };
const PHOTO = new Uint8Array([1, 2, 3]);
const PNG = new Uint8Array([137, 80, 78, 71]);

function pngResponse(bytes: Uint8Array<ArrayBuffer> = PNG): Response {
  return new Response(bytes, { headers: { "Content-Type": "image/png" } });
}

/** Records the request and answers with the given result. */
function fakeFetch(result: Response | Error) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn: typeof fetch = (input, init) => {
    calls.push({ url: String(input), init: init ?? {} });
    return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
  };
  return { fn, calls };
}

Deno.test("sends the photo and the model to /api/remove and returns the PNG", async () => {
  const fake = fakeFetch(pngResponse());
  const result = await removeBackground(config, PHOTO, "image/jpeg", fake.fn);

  assertEquals(result, PNG);
  assertEquals(fake.calls[0].url, "http://rembg.test/api/remove");
  const form = fake.calls[0].init.body as FormData;
  assertEquals(form.get("model"), "u2net");
  assertEquals(form.get("ppm"), "true");
  const file = form.get("file") as File;
  assertEquals(file.type, "image/jpeg");
  assertEquals(new Uint8Array(await file.arrayBuffer()), PHOTO);
  assertEquals(fake.calls[0].init.headers, {});
});

Deno.test("sends the token as a Bearer header when there is one", async () => {
  const fake = fakeFetch(pngResponse());
  await removeBackground({ ...config, token: "secret" }, PHOTO, "image/png", fake.fn);

  assertEquals(fake.calls[0].init.headers, { Authorization: "Bearer secret" });
});

Deno.test("HTTP error becomes a RembgError", async () => {
  const fake = fakeFetch(new Response("boom", { status: 500 }));
  const err = await assertRejects(() => removeBackground(config, PHOTO, "image/jpeg", fake.fn), RembgError);
  assertEquals(err.code, "http");
});

Deno.test("a network failure becomes a RembgError", async () => {
  const fake = fakeFetch(new TypeError("connection refused"));
  const err = await assertRejects(() => removeBackground(config, PHOTO, "image/jpeg", fake.fn), RembgError);
  assertEquals(err.code, "http");
});

Deno.test("timeout becomes a RembgError", async () => {
  const fake = fakeFetch(new DOMException("t", "TimeoutError"));
  const err = await assertRejects(() => removeBackground(config, PHOTO, "image/jpeg", fake.fn), RembgError);
  assertEquals(err.code, "timeout");
});

Deno.test("an answer that is not a PNG is invalid", async () => {
  const fake = fakeFetch(new Response("{}", { headers: { "Content-Type": "application/json" } }));
  const err = await assertRejects(() => removeBackground(config, PHOTO, "image/jpeg", fake.fn), RembgError);
  assertEquals(err.code, "invalid_output");
});

Deno.test("an empty PNG is invalid", async () => {
  const fake = fakeFetch(pngResponse(new Uint8Array()));
  const err = await assertRejects(() => removeBackground(config, PHOTO, "image/jpeg", fake.fn), RembgError);
  assertEquals(err.code, "invalid_output");
});
