import { currentUserId } from "@/lib/currentUserId";
import { supabase } from "@/lib/supabase";

jest.mock("@/lib/supabase", () => ({
  supabase: { auth: { getUser: jest.fn() } },
}));

function mockLoggedInUser(id: string | null) {
  jest.mocked(supabase.auth.getUser).mockResolvedValue({
    data: { user: id === null ? null : { id } },
    error: null,
  } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);
}

describe("currentUserId", () => {
  it("returns the id of the logged-in user", async () => {
    mockLoggedInUser("user-1");

    await expect(currentUserId()).resolves.toBe("user-1");
  });

  it("throws when there is no session", async () => {
    mockLoggedInUser(null);

    await expect(currentUserId()).rejects.toThrow("You must be logged in");
  });
});
