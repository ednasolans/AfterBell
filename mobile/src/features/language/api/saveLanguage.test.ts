import { AuthApiError, type User } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

import { saveLanguage } from "./saveLanguage";

jest.mock("@/lib/supabase", () => ({
  supabase: { auth: { updateUser: jest.fn() } },
}));

const updateUser = jest.mocked(supabase.auth.updateUser);

describe("saveLanguage", () => {
  it("updates the language in the authenticated user's profile metadata", async () => {
    updateUser.mockResolvedValueOnce({
      data: { user: { id: "user-1" } as User },
      error: null,
    });

    await saveLanguage("ca");

    expect(updateUser).toHaveBeenCalledWith({
      data: { preferred_language: "ca" },
    });
  });

  it("reports a failed update", async () => {
    updateUser.mockResolvedValueOnce({
      data: { user: null },
      error: new AuthApiError("Offline", 503, undefined),
    });
    await expect(saveLanguage("es")).rejects.toThrow("Offline");
  });
});
