import { supabase } from "@/lib/supabase";

import { fetchProviderTranslation } from "./fetchProviderTranslation";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

const invoke = jest.mocked(supabase.functions.invoke);

it("requests the selected locale without sending the source text", async () => {
  invoke.mockResolvedValueOnce({
    data: { source: "Original", description: " Traducció " },
    error: null,
  });

  await expect(fetchProviderTranslation("p1", "Original", "ca")).resolves.toBe(
    "Traducció",
  );
  expect(invoke).toHaveBeenLastCalledWith("translate-provider-description", {
    body: { providerId: "p1", locale: "ca" },
    signal: undefined,
  });
});

it("ignores a translation of a different approved version", async () => {
  invoke.mockResolvedValueOnce({
    data: { source: "Updated", description: "Nova" },
    error: null,
  });

  await expect(
    fetchProviderTranslation("p1", "Original", "ca"),
  ).resolves.toBeNull();
});
