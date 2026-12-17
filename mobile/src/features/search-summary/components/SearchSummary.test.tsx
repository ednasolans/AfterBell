import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchSearchSummary } from "../api/fetchSearchSummary";
import { type SearchSummaryFilters } from "../types";
import { SearchSummary } from "./SearchSummary";

jest.mock("../api/fetchSearchSummary", () => ({
  fetchSearchSummary: jest.fn(),
}));

const FILTERS: SearchSummaryFilters = {
  ...NO_SEARCH_FILTERS,
  query: "swimming",
  city: "Lleida",
};

const READY = {
  status: "READY",
  summary: "Two swimming activities.",
  activityCount: 2,
} as const;

async function renderSummary(
  enabled = true,
  filters: SearchSummaryFilters = FILTERS,
) {
  await render(<SearchSummary filters={filters} enabled={enabled} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("SearchSummary", () => {
  it("shows a placeholder while the summary is written", async () => {
    jest.mocked(fetchSearchSummary).mockReturnValue(new Promise(() => {}));
    await renderSummary();
    expect(
      screen.getByLabelText("Writing an AI summary of the results"),
    ).toBeOnTheScreen();
  });

  it("shows the summary with the AI label", async () => {
    jest.mocked(fetchSearchSummary).mockResolvedValue(READY);
    await renderSummary();
    expect(
      await screen.findByText("Two swimming activities."),
    ).toBeOnTheScreen();
    expect(screen.getByText("AI summary")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Written by AI from these results. Check the details of each activity.",
      ),
    ).toBeOnTheScreen();
  });

  it("says how many activities and which filters it is based on", async () => {
    jest.mocked(fetchSearchSummary).mockResolvedValue(READY);
    await renderSummary();

    expect(await screen.findByText("Based on 2 activities")).toBeOnTheScreen();
    expect(screen.getByText("Filters: “swimming” · Lleida")).toBeOnTheScreen();
  });

  it("says one activity in the singular", async () => {
    jest
      .mocked(fetchSearchSummary)
      .mockResolvedValue({ ...READY, activityCount: 1 });
    await renderSummary();

    expect(await screen.findByText("Based on 1 activity")).toBeOnTheScreen();
  });

  it("does not guess the count when the function does not say it", async () => {
    jest
      .mocked(fetchSearchSummary)
      .mockResolvedValue({ ...READY, activityCount: null });
    await renderSummary();

    await screen.findByText("Two swimming activities.");
    expect(screen.queryByText(/^Based on/)).toBeNull();
  });

  it("says when the search has no filters", async () => {
    jest.mocked(fetchSearchSummary).mockResolvedValue(READY);
    await renderSummary(true, { ...NO_SEARCH_FILTERS, query: null });

    expect(await screen.findByText("No filters")).toBeOnTheScreen();
  });

  it("explains how the summary is generated when asked", async () => {
    jest.mocked(fetchSearchSummary).mockResolvedValue(READY);
    await renderSummary();
    const how = await screen.findByRole("button", {
      name: "How is this generated?",
    });
    expect(screen.queryByText(/An AI model reads your search/)).toBeNull();

    await fireEvent.press(how);

    expect(screen.getByText(/An AI model reads your search/)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", {
        name: "How is this generated?",
        expanded: true,
      }),
    ).toBeOnTheScreen();

    await fireEvent.press(how);
    expect(screen.queryByText(/An AI model reads your search/)).toBeNull();
  });

  it("says when there is nothing to summarise", async () => {
    jest.mocked(fetchSearchSummary).mockResolvedValue({ status: "NO_RESULTS" });
    await renderSummary();

    expect(
      await screen.findByText(
        "There are no activities to summarise for this search.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /again/ })).toBeNull();
  });

  it("asks to wait when there were too many summaries, without a retry", async () => {
    jest
      .mocked(fetchSearchSummary)
      .mockResolvedValue({ status: "RATE_LIMITED" });
    await renderSummary();

    expect(
      await screen.findByText(
        "You have asked for many summaries. Try again in a while.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /again/ })).toBeNull();
  });

  it.each([
    [
      "the summary is unavailable",
      () => Promise.resolve({ status: "UNAVAILABLE" } as const),
    ],
    ["the request fails", () => Promise.reject(new Error("Network error"))],
  ])("offers to try again when %s", async (_case, firstAnswer) => {
    jest
      .mocked(fetchSearchSummary)
      .mockImplementationOnce(firstAnswer)
      .mockResolvedValue(READY);
    await renderSummary();

    expect(
      await screen.findByText("The AI summary is not available right now."),
    ).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole("button", { name: "Try the AI summary again" }),
    );

    expect(
      await screen.findByText("Two swimming activities."),
    ).toBeOnTheScreen();
    expect(fetchSearchSummary).toHaveBeenCalledTimes(2);
  });

  it("shows the placeholder while it tries again", async () => {
    jest
      .mocked(fetchSearchSummary)
      .mockResolvedValueOnce({ status: "UNAVAILABLE" })
      .mockReturnValue(new Promise(() => {}));
    await renderSummary();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Try the AI summary again" }),
    );

    await waitFor(() =>
      expect(
        screen.getByLabelText("Writing an AI summary of the results"),
      ).toBeOnTheScreen(),
    );
  });

  it("shows nothing and asks nothing while there are no results", async () => {
    await renderSummary(false);
    expect(screen.queryByText("AI summary")).toBeNull();
    expect(fetchSearchSummary).not.toHaveBeenCalled();
  });
});
