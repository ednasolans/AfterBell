import { fetchContacts } from "@/lib/providerContacts";
import { supabase } from "@/lib/supabase";
import { ACTIVITY_ROW as ROW } from "@/test-utils/recommendationFixtures";

import {
  DEFAULT_RECOMMENDATIONS_ERROR,
  fetchRecommendations,
  RECOMMENDATIONS_PAGE_SIZE,
  toRecommendationsPage,
} from "./fetchRecommendations";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));
jest.mock("@/lib/providerContacts", () => ({ fetchContacts: jest.fn() }));

const BODY = {
  status: "OK",
  activities: [
    {
      activity: ROW,
      matched_profiles: [{ id: "profile-1", first_name: "Marc" }],
      matched_count: 1,
      distance_meters: 120,
    },
  ],
  pagination: { limit: 20, offset: 0, has_more: true },
};

const invoke = jest.mocked(supabase.functions.invoke);

function failWith(code?: string) {
  invoke.mockResolvedValue({
    data: null,
    error: {
      context: { json: () => Promise.resolve({ error: { code } }) },
    },
  } as never);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(fetchContacts).mockResolvedValue(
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

describe("toRecommendationsPage", () => {
  it("maps the activity, the matched profiles and the distance", () => {
    const page = toRecommendationsPage(BODY);
    expect(page.status).toBe("OK");
    expect(page.hasMore).toBe(true);
    expect(page.recommendations).toHaveLength(1);
    expect(page.recommendations[0]).toMatchObject({
      activity: { id: "activity-1", providerId: "provider-1" },
      matchedProfiles: [{ id: "profile-1", firstName: "Marc" }],
      distanceMeters: 120,
      providerName: null,
    });
  });

  it("keeps a missing distance as null", () => {
    const body = {
      ...BODY,
      activities: [{ ...BODY.activities[0], distance_meters: null }],
    };
    expect(toRecommendationsPage(body).recommendations[0].distanceMeters).toBe(
      null,
    );
  });

  it.each(["NO_MATCHES", "NO_CITY", "NO_PROFILES", "INCOMPLETE_PROFILES"])(
    "keeps the status %s with an empty list",
    (status) => {
      const page = toRecommendationsPage({
        status,
        activities: [],
        pagination: { has_more: false },
      });
      expect(page).toEqual({ status, recommendations: [], hasMore: false });
    },
  );

  it.each([null, {}, { status: "OK" }, { status: "OTHER", activities: [] }])(
    "rejects a body the app does not understand: %j",
    (body) => {
      expect(() => toRecommendationsPage(body)).toThrow(
        DEFAULT_RECOMMENDATIONS_ERROR,
      );
    },
  );

  it("does not mutate its input", () => {
    const copy = structuredClone(BODY);
    toRecommendationsPage(BODY);
    expect(BODY).toEqual(copy);
  });
});

describe("fetchRecommendations", () => {
  it("asks the first page", async () => {
    invoke.mockResolvedValue({ data: BODY, error: null } as never);
    const page = await fetchRecommendations();
    expect(invoke).toHaveBeenCalledWith("recommendations", {
      body: { limit: RECOMMENDATIONS_PAGE_SIZE, offset: 0, profile_id: null },
    });
    expect(page.recommendations).toHaveLength(1);
  });

  it("adds the name of each provider, asked once per provider", async () => {
    const body = {
      ...BODY,
      activities: [
        BODY.activities[0],
        { ...BODY.activities[0], activity: { ...ROW, id: "activity-2" } },
        {
          ...BODY.activities[0],
          activity: { ...ROW, id: "activity-3", provider_id: "provider-2" },
        },
      ],
    };
    invoke.mockResolvedValue({ data: body, error: null } as never);
    const page = await fetchRecommendations();
    expect(fetchContacts).toHaveBeenCalledWith(["provider-1", "provider-2"]);
    expect(page.recommendations.map((item) => item.providerName)).toEqual([
      "Sports Club",
      "Sports Club",
      null,
    ]);
  });

  it("fails when the providers cannot be read", async () => {
    invoke.mockResolvedValue({ data: BODY, error: null } as never);
    jest.mocked(fetchContacts).mockRejectedValue(new Error("no sheets"));
    await expect(fetchRecommendations()).rejects.toThrow("no sheets");
  });

  it("sends the active profile, to order the activities for it", async () => {
    invoke.mockResolvedValue({ data: BODY, error: null } as never);
    await fetchRecommendations(0, "profile-1");
    expect(invoke).toHaveBeenCalledWith("recommendations", {
      body: {
        limit: RECOMMENDATIONS_PAGE_SIZE,
        offset: 0,
        profile_id: "profile-1",
      },
    });
  });

  it("asks the offset of a later page", async () => {
    invoke.mockResolvedValue({ data: BODY, error: null } as never);
    await fetchRecommendations(2);
    expect(invoke).toHaveBeenCalledWith("recommendations", {
      body: {
        limit: RECOMMENDATIONS_PAGE_SIZE,
        offset: 2 * RECOMMENDATIONS_PAGE_SIZE,
        profile_id: null,
      },
    });
  });

  it("turns the error code of the function into a message", async () => {
    failWith("forbidden");
    await expect(fetchRecommendations()).rejects.toThrow(
      "Only customers have recommendations.",
    );
  });

  it("uses a generic message for an unknown code", async () => {
    failWith("internal_error");
    await expect(fetchRecommendations()).rejects.toThrow(
      DEFAULT_RECOMMENDATIONS_ERROR,
    );
  });

  it("uses a generic message when the error has no readable body", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: { context: { json: () => Promise.reject(new Error("no body")) } },
    } as never);
    await expect(fetchRecommendations()).rejects.toThrow(
      DEFAULT_RECOMMENDATIONS_ERROR,
    );
    invoke.mockResolvedValue({
      data: null,
      error: new Error("network"),
    } as never);
    await expect(fetchRecommendations()).rejects.toThrow(
      DEFAULT_RECOMMENDATIONS_ERROR,
    );
  });
});
