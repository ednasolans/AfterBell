import { assert, assertEquals } from "jsr:@std/assert@1";
import { type ChatMessage } from "../_shared/prompts.ts";
import { handleRequest, type Deps } from "../translate-provider-description/handler.ts";

const ID = "18f976fb-837c-4bd0-8d75-3d916d791295";

function setup() {
  let source: string | null = "The school offers piano lessons.";
  const cache = new Map<string, string>();
  const calls: ChatMessage[][] = [];
  const deps: Deps = {
    isAuthenticated: async () => true,
    readApprovedDescription: async () => source,
    readTranslation: async (key) => cache.get(JSON.stringify(key)) ?? null,
    saveTranslation: async (key, description) => {
      cache.set(JSON.stringify(key), description);
    },
    translate: async (messages) => {
      calls.push(messages);
      return JSON.stringify({ description: "L’escola ofereix classes de piano." });
    },
  };
  return {
    deps,
    cache,
    calls,
    approve: (description: string | null) => { source = description; },
    request: (body: unknown = { providerId: ID, locale: "ca" }) =>
      handleRequest(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }), deps),
  };
}

Deno.test("the second read in the same language uses the cache without calling the LLM", async () => {
  const app = setup();
  const first = await app.request();
  assertEquals(first.status, 200);
  assertEquals(await first.json(), {
    source: "The school offers piano lessons.",
    description: "L’escola ofereix classes de piano.",
  });
  assertEquals(await (await app.request()).json(), {
    source: "The school offers piano lessons.",
    description: "L’escola ofereix classes de piano.",
  });
  assertEquals(app.calls.length, 1);
  assert(app.calls[0][0].content.includes("Catalan"));
  assertEquals(JSON.parse(app.calls[0][1].content), { description: "The school offers piano lessons." });
});

Deno.test("the server isolates cache entries by provider, locale and approved description", async () => {
  const app = setup();
  await app.request();
  await app.request({ providerId: ID, locale: "es" });
  await app.request({ providerId: "bf0b4511-388a-49c7-8cb1-8c31fb975655", locale: "ca" });
  app.approve("The school now offers violin lessons.");
  await app.request();
  assertEquals(app.calls.length, 4);
  assertEquals(app.cache.size, 4);

  app.approve(null);
  assertEquals((await app.request()).status, 404);
  assertEquals(app.calls.length, 4);
});

Deno.test("unauthenticated requests and unsupported locales never reach the LLM", async () => {
  const app = setup();
  assertEquals((await app.request({ providerId: ID, locale: "unsupported" })).status, 400);
  app.deps.isAuthenticated = async () => false;
  assertEquals((await app.request()).status, 401);
  assertEquals(app.calls.length, 0);
});

Deno.test("an invalid translation is not cached", async () => {
  const app = setup();
  app.deps.translate = async () => '{"description":"  "}';
  assertEquals((await app.request()).status, 502);
  assertEquals(app.cache.size, 0);
});
