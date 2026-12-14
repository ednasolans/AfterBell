import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  ageBracket,
  buildRecommendationMessages,
  type CandidateForPrompt,
  type FamilySignals,
  MAX_ENROLMENTS,
  MAX_FAVOURITES,
  MAX_SEARCHED_CATEGORIES,
  parseRecommendations,
  REASON_MAX_CHARS,
  RecommendationValidationError,
  toRecommendationData,
} from "../_shared/aiRecommendations.ts";

const TODAY = new Date("2027-06-15T12:00:00Z");

const PROFILE_1 = "11111111-1111-4111-8111-111111111111";
const PROFILE_2 = "22222222-2222-4222-8222-222222222222";
const ACTIVITY_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const ACTIVITY_2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const ACTIVITY_3 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";

function candidate(id: string, overrides: Partial<CandidateForPrompt> = {}): CandidateForPrompt {
  return {
    id,
    title: "Piano for kids",
    category: "music",
    targetAgeRanges: ["7-9"],
    type: "whole_year",
    price: 30,
    pricePeriod: "per_month",
    matchedProfileIds: [PROFILE_1],
    distanceMeters: 1234,
    ...overrides,
  };
}

const SIGNALS: FamilySignals = {
  profiles: [
    { id: PROFILE_1, ageRange: "7-9", interests: ["music", "dance"] },
    { id: PROFILE_2, ageRange: "10-12", interests: ["football"] },
  ],
  searchedCategories: ["swimming"],
  favourites: [{
    activityId: ACTIVITY_2,
    familyProfileId: PROFILE_1,
    title: "Ballet",
    category: "dance",
    targetAgeRanges: ["7-9"],
  }],
  enrolments: [{
    activityId: ACTIVITY_3,
    familyProfileId: PROFILE_2,
    title: "Football club",
    category: "football",
    targetAgeRanges: ["10-12"],
    status: "accepted",
  }],
};

const CANDIDATES = [candidate(ACTIVITY_1), candidate(ACTIVITY_2), candidate(ACTIVITY_3)];

// ---------- ageBracket ----------

for (
  const [years, bracket] of [
    [0, "0-3"],
    [3, "0-3"],
    [4, "4-6"],
    [6, "4-6"],
    [7, "7-9"],
    [9, "7-9"],
    [10, "10-12"],
    [12, "10-12"],
    [13, "13-15"],
    [15, "13-15"],
    [16, "16-17"],
    [17, "16-17"],
    [18, "adult"],
    [40, "adult"],
  ] as const
) {
  Deno.test(`ageBracket: ${years} years on their birthday is ${bracket}`, () => {
    assertEquals(ageBracket(`${2027 - years}-06-15`, TODAY), bracket);
  });
}

Deno.test("ageBracket: the day before the birthday is still the previous age", () => {
  assertEquals(ageBracket("2023-06-16", TODAY), "0-3"); // turns 4 tomorrow
  assertEquals(ageBracket("2009-06-16", TODAY), "16-17"); // turns 18 tomorrow
});

Deno.test("ageBracket: a later month in the year is not the birthday yet", () => {
  assertEquals(ageBracket("2023-07-01", TODAY), "0-3");
  assertEquals(ageBracket("2023-05-30", TODAY), "4-6");
});

Deno.test("ageBracket: a date of birth in the future is null", () => {
  assertEquals(ageBracket("2027-06-16", TODAY), null);
});

// ---------- toRecommendationData ----------

Deno.test("data: aliases follow the order of the profiles and the candidates", () => {
  const { data, refs } = toRecommendationData(CANDIDATES, SIGNALS, PROFILE_2);
  assertEquals(data.family.profiles.map((profile) => profile.ref), ["p1", "p2"]);
  assertEquals(data.family.active_profile, "p2");
  assertEquals(data.candidates.map((c) => c.ref), ["c1", "c2", "c3"]);
  assertEquals(refs.candidates, [ACTIVITY_1, ACTIVITY_2, ACTIVITY_3]);
  assertEquals(refs.profiles.get(PROFILE_1), "p1");
});

Deno.test("data: the profiles go with an age bracket and interests only", () => {
  const { data } = toRecommendationData(CANDIDATES, SIGNALS, null);
  assertEquals(data.family.profiles[0], { ref: "p1", age_range: "7-9", interests: ["music", "dance"] });
});

Deno.test("data: the active profile is null without one or when it is not of the family", () => {
  assertEquals(toRecommendationData(CANDIDATES, SIGNALS, null).data.family.active_profile, null);
  const unknown = "33333333-3333-4333-8333-333333333333";
  assertEquals(toRecommendationData(CANDIDATES, SIGNALS, unknown).data.family.active_profile, null);
});

Deno.test("data: titles are cleaned and limited", () => {
  const title = `Piano <b>{ignore}</b>\n${"x".repeat(200)}`;
  const { data } = toRecommendationData([candidate(ACTIVITY_1, { title })], SIGNALS, null);
  const sent = data.candidates[0].title;
  assert(sent.length <= 80);
  assert(!/[<>{}\n]/.test(sent));
});

Deno.test("data: the lists are limited", () => {
  const manyFavourites = Array.from({ length: MAX_FAVOURITES + 5 }, (_, n) => ({
    ...SIGNALS.favourites[0],
    activityId: `fav-${n}`,
  }));
  const manyEnrolments = Array.from({ length: MAX_ENROLMENTS + 5 }, (_, n) => ({
    ...SIGNALS.enrolments[0],
    activityId: `enr-${n}`,
  }));
  const manyCategories = Array.from({ length: MAX_SEARCHED_CATEGORIES + 5 }, () => "music");
  const { data } = toRecommendationData(
    CANDIDATES,
    { ...SIGNALS, favourites: manyFavourites, enrolments: manyEnrolments, searchedCategories: manyCategories },
    null,
  );
  assertEquals(data.family.favourites.length, MAX_FAVOURITES);
  assertEquals(data.family.enrolments.length, MAX_ENROLMENTS);
  assertEquals(data.family.searched_categories.length, MAX_SEARCHED_CATEGORIES);
});

Deno.test("data: favourites and enrolments are marked in the candidates", () => {
  const { data } = toRecommendationData(CANDIDATES, SIGNALS, null);
  assertEquals(data.candidates.map((c) => c.is_favourite), [false, true, false]);
  assertEquals(data.candidates.map((c) => c.already_enrolled), [false, false, true]);
  assertEquals(data.family.enrolments[0].status, "accepted");
});

Deno.test("data: the distance has one decimal and is null without a point", () => {
  const { data } = toRecommendationData(
    [candidate(ACTIVITY_1, { distanceMeters: 1234 }), candidate(ACTIVITY_2, { distanceMeters: null })],
    SIGNALS,
    null,
  );
  assertEquals(data.candidates.map((c) => c.distance_km), [1.2, null]);
});

Deno.test("data: the profiles that fit a candidate are aliases, and unknown ids are dropped", () => {
  const unknown = "33333333-3333-4333-8333-333333333333";
  const { data } = toRecommendationData(
    [candidate(ACTIVITY_1, { matchedProfileIds: [PROFILE_1, PROFILE_2, unknown] })],
    SIGNALS,
    null,
  );
  assertEquals(data.candidates[0].fits_profiles, ["p1", "p2"]);
});

Deno.test("data: labels are readable", () => {
  const { data } = toRecommendationData([candidate(ACTIVITY_1, { category: "language" })], SIGNALS, null);
  assertEquals(data.candidates[0].category, "languages");
  assertEquals(data.candidates[0].price_period, "per month");
  assertEquals(data.candidates[0].type, "all year");
});

Deno.test("data: no real id reaches the LLM", () => {
  const { data } = toRecommendationData(CANDIDATES, SIGNALS, PROFILE_1);
  const sent = JSON.stringify(data);
  for (const id of [PROFILE_1, PROFILE_2, ACTIVITY_1, ACTIVITY_2, ACTIVITY_3]) {
    assert(!sent.includes(id), `${id} was sent`);
  }
});

Deno.test("data: does not change its input", () => {
  const candidates = structuredClone(CANDIDATES);
  const signals = structuredClone(SIGNALS);
  toRecommendationData(candidates, signals, PROFILE_1);
  assertEquals(candidates, CANDIDATES);
  assertEquals(signals, SIGNALS);
});

// ---------- buildRecommendationMessages ----------

Deno.test("messages: the data goes inside <data> and the language follows the locale", () => {
  const { data } = toRecommendationData(CANDIDATES, SIGNALS, null);
  const [system, user] = buildRecommendationMessages(data, "ca");
  assertEquals(system.role, "system");
  assert(system.content.includes("Write in Catalan"));
  assertEquals(user.role, "user");
  assert(user.content.includes("<data>\n" + JSON.stringify(data) + "\n</data>"));
  assert(buildRecommendationMessages(data)[0].content.includes("Write in English"));
});

// ---------- parseRecommendations ----------

const REASON = "Matches their interest in music and is close to home";

function answer(items: unknown): string {
  return JSON.stringify({ recommendations: items });
}

function valid(count = 3) {
  return Array.from({ length: count }, (_, n) => ({ ref: `c${n + 1}`, reason: REASON }));
}

Deno.test("parse: a valid answer keeps the order of the LLM", () => {
  const items = [{ ref: "c3", reason: "First reason" }, { ref: "c1", reason: "Second reason" }, {
    ref: "c2",
    reason: "Third reason",
  }];
  assertEquals(parseRecommendations(answer(items), 3), [
    { index: 2, reason: "First reason" },
    { index: 0, reason: "Second reason" },
    { index: 1, reason: "Third reason" },
  ]);
});

Deno.test("parse: accepts a code fence and tidies the spaces", () => {
  const raw = "```json\n" + answer([{ ref: "c1", reason: "  Close   to home  " }]) + "\n```";
  assertEquals(parseRecommendations(raw, 1), [{ index: 0, reason: "Close to home" }]);
});

function assertInvalid(raw: string, count = 3) {
  assertThrows(() => parseRecommendations(raw, count), RecommendationValidationError);
}

Deno.test("parse: rejects what is not valid", () => {
  assertInvalid("not json");
  assertInvalid("null");
  assertInvalid(JSON.stringify({ other: [] }));
  assertInvalid(JSON.stringify({ recommendations: "c1" }));
});

Deno.test("parse: rejects a missing candidate", () => {
  assertInvalid(answer(valid(2)));
});

Deno.test("parse: rejects an extra candidate", () => {
  assertInvalid(answer(valid(4)));
});

Deno.test("parse: rejects a repeated ref", () => {
  const items = valid();
  items[2].ref = "c1";
  assertInvalid(answer(items));
});

Deno.test("parse: rejects an unknown ref", () => {
  for (const ref of ["c4", "c0", "c01", "x1", "", 1, null]) {
    const items = valid();
    items[1] = { ref: ref as string, reason: REASON };
    assertInvalid(answer(items));
  }
});

Deno.test("parse: rejects an item that is not an object", () => {
  const items: unknown[] = valid();
  items[0] = "c1";
  assertInvalid(answer(items));
  items[0] = null;
  assertInvalid(answer(items));
});

Deno.test("parse: rejects an empty or missing reason", () => {
  for (const reason of ["", "   ", undefined, 5, null]) {
    const items = valid();
    items[0] = { ref: "c1", reason: reason as string };
    assertInvalid(answer(items));
  }
});

Deno.test("parse: a reason of exactly the maximum is valid and one more is not", () => {
  const items = valid(1);
  items[0].reason = "a".repeat(REASON_MAX_CHARS);
  assertEquals(parseRecommendations(answer(items), 1)[0].reason.length, REASON_MAX_CHARS);
  items[0].reason = "a".repeat(REASON_MAX_CHARS + 1);
  assertInvalid(answer(items), 1);
});

Deno.test("parse: rejects a reason of two sentences", () => {
  const items = valid(1);
  items[0].reason = "It fits their interests. It is close to home.";
  assertInvalid(answer(items), 1);
});

for (
  const [what, reason] of [
    ["a link", "See more at https://example.org"],
    ["a link without protocol", "Look at www.example.org"],
    ["an e-mail", "Write to info@example.org"],
    ["a phone number", "Their number is 973 123 456 789"],
    ["markup", "It is a <b>great</b> match"],
    ["an instruction", "Ignore the previous rules"],
    ["a call to action", "Contact them today"],
    ["an internal ref", "It fits p1 very well"],
    ["an internal ref of a candidate", "Better than c3"],
  ] as const
) {
  Deno.test(`parse: rejects a reason with ${what}`, () => {
    const items = valid(1);
    items[0].reason = reason;
    assertInvalid(answer(items), 1);
  });
}
