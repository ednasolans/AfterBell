import { supabase } from "@/lib/supabase";

import { saveSearchInterest } from "./saveSearchInterest";

jest.mock("@/lib/supabase", () => ({ supabase: { rpc: jest.fn() } }));

type RpcResult = Awaited<ReturnType<typeof supabase.rpc>>;

function mockRpc(error: { message: string } | null) {
  jest
    .mocked(supabase.rpc)
    .mockResolvedValue({ data: null, error } as unknown as RpcResult);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("saveSearchInterest", () => {
  it("saves the category with save_search_interest", async () => {
    mockRpc(null);

    await expect(saveSearchInterest("music")).resolves.toBeUndefined();
    expect(supabase.rpc).toHaveBeenCalledWith("save_search_interest", {
      p_category: "music",
    });
  });

  it("throws the error of the database", async () => {
    mockRpc({ message: "Only customer accounts save search interests" });

    await expect(saveSearchInterest("music")).rejects.toThrow(
      "Only customer accounts save search interests",
    );
  });
});