import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import {
  fetchUnseenEnrolmentsCount,
  markEnrolmentsSeen,
} from "../api/unseenEnrolments";
import { enrolmentKeys } from "./enrolmentKeys";
import { useMarkEnrolmentsSeen } from "./useMarkEnrolmentsSeen";
import { useUnseenEnrolments } from "./useUnseenEnrolments";

jest.mock("../api/unseenEnrolments", () => ({
  fetchUnseenEnrolmentsCount: jest.fn(),
  markEnrolmentsSeen: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe("useUnseenEnrolments", () => {
  it.each([
    [2, true],
    [0, false],
  ])("with %i unseen enrolments, hasUnseen is %s", async (count, expected) => {
    jest.mocked(fetchUnseenEnrolmentsCount).mockResolvedValue(count);
    const { result } = await renderHook(() => useUnseenEnrolments(), {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasUnseen).toBe(expected);
  });

  it("shows no dot while the count loads", async () => {
    jest
      .mocked(fetchUnseenEnrolmentsCount)
      .mockReturnValue(new Promise(() => undefined));
    const { result } = await renderHook(() => useUnseenEnrolments(), {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    });

    expect(result.current.hasUnseen).toBe(false);
  });
});

describe("useMarkEnrolmentsSeen", () => {
  async function setup(isOpen: boolean, count = 1) {
    jest.mocked(fetchUnseenEnrolmentsCount).mockResolvedValue(count);
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const view = await renderHook(
      ({ open }: { open: boolean }) => useMarkEnrolmentsSeen(open),
      {
        wrapper: createQueryClientWrapper(queryClient),
        initialProps: { open: isOpen },
      },
    );
    await waitFor(() =>
      expect(queryClient.getQueryData(enrolmentKeys.unseen())).toBe(count),
    );
    return { queryClient, invalidate, ...view };
  }

  it("marks the enrolments as seen when the tab is open", async () => {
    jest.mocked(markEnrolmentsSeen).mockResolvedValue();
    const { queryClient, invalidate } = await setup(true);

    await waitFor(() => expect(markEnrolmentsSeen).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(queryClient.getQueryData(enrolmentKeys.unseen())).toBe(0),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: enrolmentKeys.mine(),
    });
  });

  it("waits until the tab is opened", async () => {
    jest.mocked(markEnrolmentsSeen).mockResolvedValue();
    const { rerender } = await setup(false);

    expect(markEnrolmentsSeen).not.toHaveBeenCalled();

    await act(async () => {
      await rerender({ open: true });
    });
    await waitFor(() => expect(markEnrolmentsSeen).toHaveBeenCalledTimes(1));
  });

  it("does nothing when everything is seen", async () => {
    await setup(true, 0);

    expect(markEnrolmentsSeen).not.toHaveBeenCalled();
  });

  it("does not try again in a loop when marking fails", async () => {
    jest.mocked(markEnrolmentsSeen).mockRejectedValue(new Error("offline"));
    const { queryClient } = await setup(true);

    await waitFor(() => expect(markEnrolmentsSeen).toHaveBeenCalledTimes(1));
    // The dot stays: the family has not been told it was seen
    expect(queryClient.getQueryData(enrolmentKeys.unseen())).toBe(1);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(markEnrolmentsSeen).toHaveBeenCalledTimes(1);
  });
});
