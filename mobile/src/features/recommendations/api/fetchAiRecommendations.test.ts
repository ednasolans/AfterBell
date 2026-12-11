import { fetchContacts } from "@/lib/providerContacts";
import { supabase } from "@/lib/supabase";
import { ACTIVITY_ROW } from "@/test-utils/recommendationFixtures";

import {
  fetchAiRecommendations,
  toAiRecommendationsResult,
} from "./fetchAiRecommendations";
import { DEFAULT_RECOMMENDATIONS_ERROR } from "./fetchRecommendations";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));
jest.mock("@/lib/providerContacts", () => ({ fetchContacts: jest.fn() }));

const ITEM = {
  activity: ACTIVITY_ROW,
  matched_profiles: [{ id: "profile-1", first_name: "Marc" }],
  matched_count: 1,
  distance_meters: 120,
  reason: "Close to home.",
};
const BODY = { status: "OK", source: "ai", activities: [ITEM] };

const invoke = jest.mocked(supabase.functions.invoke);

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(fetchContacts)
    .mockResolvedValue(
      new Map([
        [
          "provider-1",
          {
            name: "Sports Club",
            email: null,
            phoneNumber: null,
            website: null,
          },
        ],
      ]),
    );
});

describe("toAiRecommendationsResult", () => {
  it("maps the source and the reason of each activity", () => {
    const result = toAiRecommendationsResult(BODY);
    expect(result.status).toBe("OK");
    expect(result.source).toBe("ai");
    expect(result.recommendations[0]).toMatchObject({
      activity: { id: "activity-1" },
      matchedProfiles: [{ id: "profile-1", firstName: "Marc" }],
      reason: "Close to home.",
    });
  });

  it.each([null, undefined, ""])("keeps a reason of %j as null", (reason) => {
    const body = { ...BODY, activities: [{ ...ITEM, reason }] };
    expect(toAiRecommendationsResult(body).recommendations[0].reason).toBe(
      null,
    );
  });

  it("has no reasons when the list comes from the rules", () => {
    const body = {
      status: "OK",
      source: "rules",
      activities: [{ ...ITEM, reason: null }],
    };
    const result = toAiRecommendationsResult(body);
    expect(result.source).toBe("rules");
    expect(result.recommendations[0].reason).toBe(null);
  });

  it("keeps a status that asks for data, with an empty list", () => {
    const result = toAiRecommendationsResult({
      status: "NO_CITY",
      source: "rules",
      activities: [],
    });
    expect(result).toEqual({
      status: "NO_CITY",
      source: "rules",
      recommendations: [],
    });
  });

  it.each([
    null,
    {},
    { status: "OK", activities: [] },
    { ...BODY, source: "other" },
    { source: "ai", activities: [] },
  ])("rejects a body the app does not understand: %j", (body) => {
    expect(() => toAiRecommendationsResult(body)).toThrow(
      DEFAULT_RECOMMENDATIONS_ERROR,
    );
  });

  it("does not mutate its input", () => {
    const copy = structuredClone(BODY);
    toAiRecommendationsResult(BODY);
    expect(BODY).toEqual(copy);
  });
});

describe("fetchAiRecommendations", () => {
  it("sends the active profile and the language, and adds the provider", async () => {
    invoke.mockResolvedValue({ data: BODY, error: null } as never);
    const result = await fetchAiRecommendations("profile-1", "ca");
    expect(invoke).toHaveBeenCalledWith("ai-recommendations", {
      body: { profile_id: "profile-1", locale: "ca" },
    });
    expect(result.recommendations[0]).toMatchObject({
      providerName: "Sports Club",
      reason: "Close to home.",
    });
  });

  it("turns the error code of the function into a message", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: {
        context: {
          json: () => Promise.resolve({ error: { code: "forbidden" } }),
        },
      },
    } as never);
    await expect(fetchAiRecommendations(null, "en")).rejects.toThrow(
      "Only customers have recommendations.",
    );
  });

  it("uses the default message when the error has no code", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("500") } as never);
    await expect(fetchAiRecommendations(null, "en")).rejects.toThrow(
      DEFAULT_RECOMMENDATIONS_ERROR,
    );
  });
});
