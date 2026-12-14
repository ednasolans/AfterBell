import { renderHook, waitFor } from "@testing-library/react-native";

import { recommendationKeys } from "@/lib/recommendationKeys";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";
import { makeAiResult } from "@/test-utils/recommendationFixtures";

import { fetchAiRecommendations } from "../api/fetchAiRecommendations";
import {
  AI_RECOMMENDATIONS_STALE_MS,
  useAiRecommendations,
} from "./useAiRecommendations";

jest.mock("../api/fetchAiRecommendations", () => ({
  fetchAiRecommendations: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
});

describe("useAiRecommendations", () => {
  it("asks for the active profile in the language of the app", async () => {
    jest.mocked(fetchAiRecommendations).mockResolvedValue(makeAiResult());
    const { result } = await renderHook(() => useAiRecommendations("p-1"), {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchAiRecommendations).toHaveBeenCalledWith("p-1", "en");
    expect(result.current.data?.source).toBe("ai");
  });

  it("does not ask while it is disabled", async () => {
    await renderHook(() => useAiRecommendations(null, false), {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    });
    expect(fetchAiRecommendations).not.toHaveBeenCalled();
  });

  it("is reloaded by the invalidation of every recommendation", async () => {
    jest.mocked(fetchAiRecommendations).mockResolvedValue(makeAiResult());
    const client = createTestQueryClient();
    const { result } = await renderHook(() => useAiRecommendations("p-1"), {
      wrapper: createQueryClientWrapper(client),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    await client.invalidateQueries({ queryKey: recommendationKeys.all });
    await waitFor(() =>
      expect(fetchAiRecommendations).toHaveBeenCalledTimes(2),
    );
  });

  it("keeps the answer for a few minutes", () => {
    expect(AI_RECOMMENDATIONS_STALE_MS).toBe(5 * 60_000);
  });
});
