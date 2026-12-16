import { supabase } from "@/lib/supabase";

import {
  acceptFamilyInvitation,
  createFamilyInvitation,
  familyInvitationLink,
} from "./familyInvitations";

jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: jest.fn() },
}));

function mockRpc(data: unknown, error: { message: string } | null) {
  jest
    .mocked(supabase.rpc)
    .mockResolvedValue({ data, error } as unknown as Awaited<
      ReturnType<typeof supabase.rpc>
    >);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("createFamilyInvitation", () => {
  it("returns the token of the new invitation", async () => {
    mockRpc("abc123", null);

    expect(await createFamilyInvitation()).toBe("abc123");
    expect(supabase.rpc).toHaveBeenCalledWith("create_family_invitation");
  });

  it("fails with the message of the database", async () => {
    mockRpc(null, { message: "Only family accounts can invite to a family" });

    await expect(createFamilyInvitation()).rejects.toThrow(
      "Only family accounts can invite to a family",
    );
  });
});

describe("acceptFamilyInvitation", () => {
  it("sends the token", async () => {
    mockRpc("group-1", null);

    await acceptFamilyInvitation("abc123");
    expect(supabase.rpc).toHaveBeenCalledWith("accept_family_invitation", {
      p_token: "abc123",
    });
  });

  it("fails with the message of the database", async () => {
    mockRpc(null, { message: "This invitation has expired" });

    await expect(acceptFamilyInvitation("abc123")).rejects.toThrow(
      "This invitation has expired",
    );
  });
});

describe("familyInvitationLink", () => {
  const original = process.env.EXPO_PUBLIC_SUPABASE_URL;
  afterEach(() => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = original;
  });

  it("is an http link to the join-family function, so chats show it as a link", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "http://192.168.1.58:54321";

    expect(familyInvitationLink("abc123")).toBe(
      "http://192.168.1.58:54321/functions/v1/join-family?token=abc123",
    );
  });

  it("fails without the address of Supabase", () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;

    expect(() => familyInvitationLink("abc123")).toThrow(
      "Missing EXPO_PUBLIC_SUPABASE_URL",
    );
  });

  it("works with the remote project and a final slash", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.supabase.co/";

    expect(familyInvitationLink("abc123")).toBe(
      "https://project.supabase.co/functions/v1/join-family?token=abc123",
    );
  });
});
