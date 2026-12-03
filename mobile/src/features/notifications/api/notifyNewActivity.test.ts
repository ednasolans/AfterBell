import { supabase } from "@/lib/supabase";

import { notifyNewActivity } from "./notifyNewActivity";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

function mockInvoke(error: { message: string } | null) {
  jest
    .mocked(supabase.functions.invoke)
    .mockResolvedValue({ data: null, error } as never);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("notifyNewActivity", () => {
  it("calls notify-new-activity with the activity", async () => {
    mockInvoke(null);

    await expect(notifyNewActivity("activity-1")).resolves.toBeUndefined();
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      "notify-new-activity",
      { body: { activityId: "activity-1" } },
    );
  });

  it("throws the error of the function", async () => {
    mockInvoke({ message: "Edge Function returned a non-2xx status code" });

    await expect(notifyNewActivity("activity-1")).rejects.toThrow(
      "Edge Function returned a non-2xx status code",
    );
  });
});