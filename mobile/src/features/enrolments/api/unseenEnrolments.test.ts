import { supabase } from "@/lib/supabase";

import {
  fetchUnseenEnrolmentsCount,
  markEnrolmentsSeen,
} from "./unseenEnrolments";

jest.mock("@/lib/supabase", () => ({ supabase: { rpc: jest.fn() } }));

function mockRpc(result: { data: unknown; error: { message: string } | null }) {
  jest.mocked(supabase.rpc).mockResolvedValue(result as never);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("fetchUnseenEnrolmentsCount", () => {
  it("returns how many accepted requests are unseen", async () => {
    mockRpc({ data: 2, error: null });

    await expect(fetchUnseenEnrolmentsCount()).resolves.toBe(2);
    expect(supabase.rpc).toHaveBeenCalledWith("unseen_enrolments_count");
  });

  it("throws when the database returns an error", async () => {
    mockRpc({ data: null, error: { message: "Database error" } });

    await expect(fetchUnseenEnrolmentsCount()).rejects.toThrow(
      "Database error",
    );
  });
});

describe("markEnrolmentsSeen", () => {
  it("marks the enrolments as seen", async () => {
    mockRpc({ data: null, error: null });

    await expect(markEnrolmentsSeen()).resolves.toBeUndefined();
    expect(supabase.rpc).toHaveBeenCalledWith("mark_enrolments_seen");
  });

  it("throws when the database returns an error", async () => {
    mockRpc({ data: null, error: { message: "Database error" } });

    await expect(markEnrolmentsSeen()).rejects.toThrow("Database error");
  });
});
