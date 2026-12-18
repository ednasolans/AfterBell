import { supabase } from "@/lib/supabase";

import { notifyEnrolmentAccepted } from "./notifyEnrolmentAccepted";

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

describe("notifyEnrolmentAccepted", () => {
  it("calls notify-enrolment-accepted with the request", async () => {
    mockInvoke(null);

    await expect(notifyEnrolmentAccepted("r1")).resolves.toBeUndefined();
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      "notify-enrolment-accepted",
      { body: { requestId: "r1" } },
    );
  });

  it("throws the error of the function", async () => {
    mockInvoke({ message: "Edge Function returned a non-2xx status code" });

    await expect(notifyEnrolmentAccepted("r1")).rejects.toThrow(
      "Edge Function returned a non-2xx status code",
    );
  });
});
