import { supabase } from "@/lib/supabase";

import { hasPushToken, registerPushToken, removePushToken } from "./pushTokens";

jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: jest.fn(), from: jest.fn() },
}));

const TOKEN = "ExponentPushToken[abc]";
type RpcResult = Awaited<ReturnType<typeof supabase.rpc>>;

function mockQuery(result: { data?: unknown; error: { message: string } | null }) {
  const query = {
    select: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn(),
    maybeSingle: jest.fn().mockResolvedValue(result),
  };
  // eq() ends the delete query and continues the select one
  query.eq.mockImplementation(() =>
    Object.assign(Promise.resolve(result), query),
  );
  jest.mocked(supabase.from).mockReturnValue(query as never);
  return query;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("registerPushToken", () => {
  it("registers the token with register_push_token", async () => {
    jest.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as unknown as RpcResult);

    await registerPushToken(TOKEN, "android");
    expect(supabase.rpc).toHaveBeenCalledWith("register_push_token", {
      p_token: TOKEN,
      p_platform: "android",
    });
  });

  it("throws the error of the database", async () => {
    jest.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: { message: "Only customer accounts receive notifications" },
    } as unknown as RpcResult);

    await expect(registerPushToken(TOKEN, "ios")).rejects.toThrow(
      "Only customer accounts receive notifications",
    );
  });
});

describe("removePushToken", () => {
  it("deletes the token of this device", async () => {
    const query = mockQuery({ error: null });

    await removePushToken(TOKEN);
    expect(supabase.from).toHaveBeenCalledWith("push_tokens");
    expect(query.delete).toHaveBeenCalled();
    expect(query.eq).toHaveBeenCalledWith("token", TOKEN);
  });

  it("throws the error of the database", async () => {
    mockQuery({ error: { message: "boom" } });

    await expect(removePushToken(TOKEN)).rejects.toThrow("boom");
  });
});

describe("hasPushToken", () => {
  it("is true when the token is saved", async () => {
    mockQuery({ data: { id: "1" }, error: null });

    await expect(hasPushToken(TOKEN)).resolves.toBe(true);
  });

  it("is false when it is not", async () => {
    mockQuery({ data: null, error: null });

    await expect(hasPushToken(TOKEN)).resolves.toBe(false);
  });

  it("throws the error of the database", async () => {
    mockQuery({ data: null, error: { message: "boom" } });

    await expect(hasPushToken(TOKEN)).rejects.toThrow("boom");
  });
});