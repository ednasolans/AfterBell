import { fetchActivityRatings } from "./activityRatings";
import { supabase } from "./supabase";

jest.mock("./supabase", () => ({ supabase: { rpc: jest.fn() } }));

function mockRpc(result: unknown) {
  jest
    .mocked(supabase.rpc)
    .mockResolvedValue(result as Awaited<ReturnType<typeof supabase.rpc>>);
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("fetchActivityRatings", () => {
  it("asks for the ratings of the activities", async () => {
    mockRpc({ data: [], error: null });

    await fetchActivityRatings(["a1", "a2"]);

    expect(supabase.rpc).toHaveBeenCalledWith("activity_ratings", {
      p_activity_ids: ["a1", "a2"],
    });
  });

  it("maps the rating of every activity with reviews", async () => {
    mockRpc({
      data: [{ activity_id: "a1", average_rating: 4.3, review_count: 12 }],
      error: null,
    });

    const ratings = await fetchActivityRatings(["a1", "a2"]);

    expect(ratings.get("a1")).toEqual({ averageRating: 4.3, reviewCount: 12 });
    expect(ratings.has("a2")).toBe(false);
  });

  it("throws the error of the database", async () => {
    mockRpc({ data: null, error: { message: "database error" } });

    await expect(fetchActivityRatings(["a1"])).rejects.toThrow(
      "database error",
    );
  });
});
