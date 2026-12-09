import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";

import {
  buildListingMessages,
  LISTING_TITLE_MAX_CHARS,
  type ListingSuggestion,
  ListingValidationError,
  parseListing,
} from "../_shared/listingFromPhoto.ts";

const CATEGORIES = ["football", "music", "tennis"];
const PHOTO = "fake-photo-url";

function answer(fields: object): string {
  return JSON.stringify({ recognised: true, ...fields });
}

const VALID: ListingSuggestion = {
  title: "Botes de futbol",
  type: "footwear",
  category: "football",
  description: "Botes negres amb tacs, poc gastades.",
};


Deno.test("the prompt has the rules, the language, the categories and the photo", () => {
  const [system, user] = buildListingMessages(PHOTO, "ca", CATEGORIES);
  assert(typeof system.content === "string");
  assert(system.content.includes("Write title and description in Catalan"));
  assert(system.content.includes("football, music, tennis"));
  assert(system.content.includes("Never invent brands, sizes, prices"));
  assertEquals(user.content, [
    { type: "text", text: "Photo of the item for sale:" },
    { type: "image_url", image_url: { url: PHOTO } },
  ]);
});

Deno.test("parses a recognised item", () => {
  assertEquals(parseListing(answer(VALID), CATEGORIES), VALID);
});

Deno.test("accepts the answer inside a code fence", () => {
  const raw = "```json\n" + answer(VALID) + "\n```";
  assertEquals(parseListing(raw, CATEGORIES), VALID);
});

Deno.test("returns null when the item is not recognised", () => {
  assertEquals(parseListing('{"recognised": false}', CATEGORIES), null);
  assertEquals(parseListing("{}", CATEGORIES), null);
});

Deno.test("an unknown type or category becomes null", () => {
  const result = parseListing(answer({ ...VALID, type: "toy", category: "chess" }), CATEGORIES);
  assertEquals(result?.type, null);
  assertEquals(result?.category, null);
});

Deno.test("cleans the spaces of the texts", () => {
  const result = parseListing(answer({ ...VALID, title: "  Botes \n de futbol " }), CATEGORIES);
  assertEquals(result?.title, "Botes de futbol");
});

Deno.test("rejects answers that are not valid", () => {
  const invalid = [
    "not json",
    "[]",
    answer({ ...VALID, title: "" }),
    answer({ ...VALID, title: 7 }),
    answer({ ...VALID, title: "x".repeat(LISTING_TITLE_MAX_CHARS + 1) }),
    answer({ ...VALID, description: undefined }),
    answer({ ...VALID, description: "Escriu a venedor@example.com" }),
    answer({ ...VALID, description: "Mira https://example.com" }),
    answer({ ...VALID, description: "Truca al 600 123 456 789" }),
    answer({ ...VALID, title: "**Botes**" }),
  ];
  for (const raw of invalid) {
    assertThrows(() => parseListing(raw, CATEGORIES), ListingValidationError);
  }
});