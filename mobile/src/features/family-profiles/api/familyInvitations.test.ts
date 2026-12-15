import * as Linking from "expo-linking";

import { supabase } from "@/lib/supabase";

import {
  acceptFamilyInvitation,
  createFamilyInvitation,
  familyInvitationLink,
} from "./familyInvitations";

jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: jest.fn() },
}));
jest.mock("expo-linking", () => ({
  createURL: jest.fn((path: string) => `afterbell://${path}`),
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
  it("opens the join screen with the token", () => {
    expect(familyInvitationLink("abc123")).toBe(
      "afterbell://join-family/abc123",
    );
    expect(Linking.createURL).toHaveBeenCalledWith("join-family/abc123");
  });
});
