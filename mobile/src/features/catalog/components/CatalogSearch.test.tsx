import DateTimePicker from "@react-native-community/datetimepicker";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { createRef } from "react";
import { Text, TextInput } from "react-native";

import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";
import { SEARCH_DEBOUNCE_MS } from "@/lib/searchText";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { SEARCH_PAGE_SIZE } from "../api/searchActivities";
import {
  makeActivity,
  makeCatalogActivity,
  renderWithQuery,
  TEST_PROFILE_ID,
} from "../testFixtures";
import { CatalogSearch, type CatalogSearchHandle } from "./CatalogSearch";

// The tests never reach the database: every request is mocked below
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const mockList = jest.fn();
const mockSearch = jest.fn();
const mockCount = jest.fn();
const mockSummary = jest.fn();

const mockSaveInterest = jest.fn();
jest.mock("@/features/notifications/api/saveSearchInterest", () => ({
  saveSearchInterest: (...args: unknown[]) => mockSaveInterest(...args),
}));

jest.mock("../api/fetchCatalogActivities", () => ({
  fetchCatalogActivities: () => mockList(),
}));
const mockSearchProfile = jest.fn();
// The family profile is checked on its own, so the other checks stay short
jest.mock("../api/searchCatalogActivities", () => ({
  searchCatalogActivities: (
    query: string,
    filters: unknown,
    page: number,
    profileId: string | null,
  ) => {
    mockSearchProfile(profileId);
    return mockSearch(query, filters, page);
  },
}));
jest.mock("@/lib/availableFilters", () => ({
  fetchAvailableFilters: () =>
    Promise.resolve({
      categories: ["music", "swimming"],
      cities: ["Lleida", "Tàrrega"],
      prices: [{ period: "per_month", min: 30, max: 80 }],
    }),
}));
jest.mock("@/features/search-summary/api/fetchSearchSummary", () => ({
  fetchSearchSummary: (...args: unknown[]) => mockSummary(...args),
}));
jest.mock("../api/searchActivities", () => ({
  ...jest.requireActual("../api/searchActivities"),
  countSearchActivities: (...args: unknown[]) => mockCount(...args),
}));

const FULL_LIST = makeCatalogActivity({
  activity: makeActivity({ id: "all-1", title: "Every activity" }),
});

function result(id: string, title: string, isTutor = false) {
  return makeCatalogActivity({
    activity: makeActivity({ id, title, isTutor }),
  });
}

async function renderSearch(onOpen = jest.fn()) {
  const screen = await renderWithQuery(<CatalogSearch onOpen={onOpen} />);
  await waitFor(() => expect(screen.getByText("Every activity")).toBeTruthy());
  return screen;
}

// Types a text. The search starts after the pause of the debounce (real
// timers: the timing itself is tested in useDebouncedValue.test.ts), so the
// checks that follow wait with waitFor/findBy.
async function type(
  screen: Awaited<ReturnType<typeof renderSearch>>,
  text: string,
) {
  await fireEvent.changeText(screen.getByLabelText("Search activities"), text);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockList.mockResolvedValue([FULL_LIST]);
  mockCount.mockResolvedValue(2);
  mockSummary.mockResolvedValue({ status: "UNAVAILABLE" });
  mockSaveInterest.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("CatalogSearch", () => {
  it("shows the full list and no clear button before typing", async () => {
    const screen = await renderSearch();

    expect(screen.getByLabelText("Search activities")).toBeTruthy();
    expect(screen.queryByLabelText("Clear search")).toBeNull();
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it("switches between activities and events and opens the selected event", async () => {
    mockList.mockResolvedValue([
      FULL_LIST,
      makeCatalogActivity({
        activity: makeActivity({
          id: "course-1",
          title: "Short course",
          type: "temporary",
        }),
      }),
      makeCatalogActivity({
        activity: makeActivity({
          id: "event-1",
          title: "Summer event",
          type: "event",
        }),
      }),
    ]);
    const onOpen = jest.fn();
    const screen = await renderSearch(onOpen);

    expect(
      screen.getByRole("radio", { name: "Activities", checked: true }),
    ).toBeTruthy();
    expect(screen.getByText("Short course")).toBeTruthy();
    expect(screen.queryByText("Summer event")).toBeNull();

    await fireEvent.press(screen.getByRole("radio", { name: "Events" }));
    expect(
      screen.getByRole("radio", { name: "Events", checked: true }),
    ).toBeTruthy();
    expect(screen.queryByText("Every activity")).toBeNull();
    expect(screen.queryByText("Short course")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Open Summer event" }),
    );
    expect(onOpen).toHaveBeenCalledWith("event-1");

    await fireEvent.press(screen.getByRole("radio", { name: "Activities" }));
    expect(screen.getByText("Every activity")).toBeTruthy();
    expect(screen.queryByText("Summer event")).toBeNull();
  });

  it("keeps the active search when switching and can find events on a later page", async () => {
    const firstPage = Array.from({ length: SEARCH_PAGE_SIZE }, (_, index) =>
      result(`r${index}`, `Result ${index}`),
    );
    mockSearch.mockImplementation(async (_query, _filters, page) =>
      page === 0
        ? firstPage
        : [
            makeCatalogActivity({
              activity: makeActivity({
                id: "event-2",
                title: "Music festival",
                type: "event",
              }),
            }),
          ],
    );
    const screen = await renderSearch();
    await type(screen, "music");
    await screen.findByText("Result 0");
    await fireEvent.press(screen.getByRole("radio", { name: "Events" }));

    expect(screen.queryByText("Result 0")).toBeNull();
    expect(screen.queryByText('No events match "music".')).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Load more results" }),
    );
    expect(await screen.findByText("Music festival")).toBeTruthy();
    expect(screen.getByLabelText("Search activities").props.value).toBe(
      "music",
    );
    expect(mockSearch).toHaveBeenLastCalledWith("music", NO_SEARCH_FILTERS, 1);
  });

  it("combines event type and date controls and can clear them", async () => {
    const event = makeActivity({
      id: "event-221",
      type: "event",
      eventType: "sport",
      startDate: "2099-07-01",
      endDate: "2099-07-10",
      title: "Summer tournament",
    });
    mockList.mockResolvedValue([
      FULL_LIST,
      makeCatalogActivity({ activity: event }),
      makeCatalogActivity({
        activity: {
          ...event,
          id: "old",
          title: "Spring tournament",
          startDate: "2099-05-01",
          endDate: "2099-05-02",
        },
      }),
      makeCatalogActivity({
        activity: {
          ...event,
          id: "museum",
          title: "Museum tour",
          eventType: "cultural",
        },
      }),
    ]);
    const screen = await renderSearch();
    expect(screen.queryByRole("checkbox", { name: "Sport" })).toBeNull();

    await fireEvent.press(screen.getByRole("radio", { name: "Events" }));
    expect(screen.queryByRole("checkbox", { name: "Football" })).toBeNull();
    expect(screen.queryByText("Event types")).toBeNull();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Sport" }));
    expect(screen.queryByText("Museum tour")).toBeNull();
    expect(screen.getByText("Spring tournament")).toBeTruthy();

    expect(screen.queryByText("Start date")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Start date: Any start date" }),
    );
    const props = jest.mocked(DateTimePicker).mock.lastCall?.[0];
    expect(props).toBeDefined();
    await act(() => props?.onValueChange?.({} as never, new Date(2099, 6, 10)));

    // Nothing changes until the filters are applied
    expect(screen.getByText("Spring tournament")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Apply filters" }),
    );
    expect(screen.getByText("Summer tournament")).toBeTruthy();
    expect(screen.queryByText("Spring tournament")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: /^Filters/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Reset" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Apply filters" }),
    );
    expect(screen.getByText("Spring tournament")).toBeTruthy();
    expect(screen.queryByText("Museum tour")).toBeNull();
  });

  it("searches once after a pause, not once per key", async () => {
    mockSearch.mockResolvedValue([]);
    const screen = await renderSearch();
    const input = screen.getByLabelText("Search activities");

    await fireEvent.changeText(input, "m");
    await fireEvent.changeText(input, "mu");
    await fireEvent.changeText(input, "mus");
    expect(mockSearch).not.toHaveBeenCalled();

    await waitFor(() => expect(mockSearch).toHaveBeenCalledTimes(1));
    expect(mockSearch).toHaveBeenCalledWith("mus", NO_SEARCH_FILTERS, 0);
  });

  it("searches with the active family profile, to mark its favourites", async () => {
    mockSearch.mockResolvedValue([]);
    const screen = await renderSearch();

    await type(screen, "music");

    await waitFor(() =>
      expect(mockSearchProfile).toHaveBeenCalledWith(TEST_PROFILE_ID),
    );
  });

  it("searches at once when the text is submitted", async () => {
    mockSearch.mockResolvedValue([]);
    const screen = await renderSearch();
    const input = screen.getByLabelText("Search activities");

    await fireEvent.changeText(input, "  music ");
    await fireEvent(input, "submitEditing");

    // Sooner than the pause of the debounce
    await waitFor(
      () =>
        expect(mockSearch).toHaveBeenCalledWith("music", NO_SEARCH_FILTERS, 0),
      { timeout: SEARCH_DEBOUNCE_MS / 2 },
    );
  });

  it("shows the results with their count, tutor offers included", async () => {
    mockSearch.mockResolvedValue([
      result("r1", "Piano lessons"),
      result("r2", "Maths tutor", true),
    ]);
    const screen = await renderSearch();

    await type(screen, "lessons");

    await waitFor(() =>
      expect(screen.getByText("2 activities found")).toBeTruthy(),
    );
    expect(screen.getByText("Piano lessons")).toBeTruthy();
    expect(screen.getByText("Maths tutor")).toBeTruthy();
    expect(screen.queryByText("Every activity")).toBeNull();
  });
  it("shows the AI summary of the results above them", async () => {
    mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
    mockSummary.mockResolvedValue({
      status: "READY",
      summary: "One piano activity for children.",
    });
    const screen = await renderSearch();

    await type(screen, " piano ");

    expect(
      await screen.findByText("One piano activity for children."),
    ).toBeTruthy();
    expect(screen.getByText("AI summary")).toBeTruthy();
    expect(screen.getByText("Piano lessons")).toBeTruthy();
    expect(mockSummary).toHaveBeenCalledWith(
      { ...NO_SEARCH_FILTERS, query: "piano" },
      "en",
      expect.anything(),
    );
  });

  it("asks for no AI summary when nothing is found", async () => {
    mockSearch.mockResolvedValue([]);
    const screen = await renderSearch();

    await type(screen, "nothing");

    expect(
      await screen.findByText('No activities match "nothing".'),
    ).toBeTruthy();
    expect(mockSummary).not.toHaveBeenCalled();
    expect(screen.queryByText("AI summary")).toBeNull();
  });

  it("says when one activity is found", async () => {
    mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
    mockCount.mockResolvedValue(1);
    const screen = await renderSearch();

    await type(screen, "piano");

    await waitFor(() =>
      expect(screen.getByText("1 activity found")).toBeTruthy(),
    );
  });

  it("loads the next page at the end of the list", async () => {
    const firstPage = Array.from({ length: SEARCH_PAGE_SIZE }, (_, index) =>
      result(`r${index}`, `Result ${index}`),
    );
    mockSearch
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([result("last", "Last result")]);
    const screen = await renderSearch();
    await type(screen, "result");
    await waitFor(() => expect(screen.getByText("Result 0")).toBeTruthy());

    await fireEvent(screen.getByTestId("search-results"), "endReached");

    await waitFor(() =>
      expect(mockSearch).toHaveBeenLastCalledWith(
        "result",
        NO_SEARCH_FILTERS,
        1,
      ),
    );
  });

  it("does not ask for another page after a short one", async () => {
    mockSearch.mockResolvedValue([result("r1", "Only result")]);
    const screen = await renderSearch();
    await type(screen, "only");
    await waitFor(() => expect(screen.getByText("Only result")).toBeTruthy());

    await fireEvent(screen.getByTestId("search-results"), "endReached");

    expect(mockSearch).toHaveBeenCalledTimes(1);
  });

  it("shows a message with a suggestion when nothing is found", async () => {
    mockSearch.mockResolvedValue([]);
    mockCount.mockResolvedValue(0);
    const screen = await renderSearch();

    await type(screen, "zzz");

    await waitFor(() =>
      expect(screen.getByText('No activities match "zzz".')).toBeTruthy(),
    );
    expect(screen.getByText(/Try other words/)).toBeTruthy();
  });

  it("shows an error and searches again on retry", async () => {
    mockSearch
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([result("r1", "Piano lessons")]);
    const screen = await renderSearch();

    await type(screen, "piano");
    await waitFor(() =>
      expect(
        screen.getByText("The search could not be completed."),
      ).toBeTruthy(),
    );

    await fireEvent.press(screen.getByText("Try again"));

    await waitFor(() => expect(screen.getByText("Piano lessons")).toBeTruthy());
  });

  it("asks for one more character instead of searching with one", async () => {
    const screen = await renderSearch();

    await type(screen, "a");

    expect(
      await screen.findByText("Type at least 2 characters to search."),
    ).toBeTruthy();
    expect(screen.getByText("Every activity")).toBeTruthy();
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it("clears the text and goes back to the full list", async () => {
    mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
    const screen = await renderSearch();
    await type(screen, "piano");
    await waitFor(() => expect(screen.getByText("Piano lessons")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Clear search"));

    await waitFor(() =>
      expect(screen.getByText("Every activity")).toBeTruthy(),
    );
    expect(screen.getByLabelText("Search activities").props.value).toBe("");
    expect(screen.queryByLabelText("Clear search")).toBeNull();
  });

  it("keeps the text and the results when an activity is opened", async () => {
    mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
    const onOpen = jest.fn();
    const screen = await renderSearch(onOpen);
    await type(screen, "piano");
    await waitFor(() => expect(screen.getByText("Piano lessons")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Open Piano lessons"));

    expect(onOpen).toHaveBeenCalledWith("r1");
    expect(screen.getByLabelText("Search activities").props.value).toBe(
      "piano",
    );
    expect(screen.getByText("Piano lessons")).toBeTruthy();
  });

  describe("filters", () => {
    const LLEIDA_MUSIC = {
      ...NO_SEARCH_FILTERS,
      categories: ["music"],
      city: "Lleida",
    };

    // Chooses music in the category row, then Lleida in the panel
    async function filterMusicInLleida(
      screen: Awaited<ReturnType<typeof renderSearch>>,
    ) {
      await fireEvent.press(screen.getByRole("checkbox", { name: "Music" }));
      await fireEvent.press(screen.getByRole("button", { name: /^Filters/ }));
      await fireEvent.press(
        await screen.findByRole("button", { name: /^City/ }),
      );
      await fireEvent.press(screen.getByRole("radio", { name: "Lleida" }));
      await fireEvent.press(
        screen.getByRole("button", { name: "Apply filters" }),
      );
    }

    it("searches with the filters alone, without a text", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderSearch();

      await filterMusicInLleida(screen);

      await waitFor(() =>
        expect(screen.getByText("Piano lessons")).toBeTruthy(),
      );
      expect(mockSearch).toHaveBeenCalledWith("", LLEIDA_MUSIC, 0);
      expect(mockCount).toHaveBeenCalledWith("", LLEIDA_MUSIC);
      expect(screen.queryByRole("header", { name: "Filters" })).toBeNull();
      expect(screen.queryByText("Every activity")).toBeNull();
    });

    it("asks for the AI summary with the same filters", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderSearch();

      await filterMusicInLleida(screen);

      await waitFor(() =>
        expect(mockSummary).toHaveBeenCalledWith(
          { ...LLEIDA_MUSIC, query: null },
          "en",
          expect.anything(),
        ),
      );
    });

    it("combines the filters with the text", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderSearch();
      await type(screen, "piano");
      await waitFor(() =>
        expect(mockSearch).toHaveBeenCalledWith("piano", NO_SEARCH_FILTERS, 0),
      );

      await filterMusicInLleida(screen);

      await waitFor(() =>
        expect(mockSearch).toHaveBeenCalledWith("piano", LLEIDA_MUSIC, 0),
      );
    });

    it("keeps the filters when the text is too short", async () => {
      mockSearch.mockResolvedValue([]);
      const screen = await renderSearch();
      await filterMusicInLleida(screen);

      await type(screen, "p");

      expect(
        await screen.findByText("Type at least 2 characters to search."),
      ).toBeTruthy();
      expect(mockSearch).toHaveBeenLastCalledWith("", LLEIDA_MUSIC, 0);
      expect(screen.queryByText("Every activity")).toBeNull();
    });

    it("says when nothing matches the filters", async () => {
      mockSearch.mockResolvedValue([]);
      mockCount.mockResolvedValue(0);
      const screen = await renderSearch();

      await filterMusicInLleida(screen);

      expect(
        await screen.findByText("No activities match these filters."),
      ).toBeTruthy();
      expect(
        screen.getByText("Remove some filters to see more activities."),
      ).toBeTruthy();
    });

    it("removes one filter from its chip", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderSearch();
      await filterMusicInLleida(screen);
      // The filters are in the header of the list, drawn again with the results
      await screen.findByText("Piano lessons");

      await fireEvent.press(
        screen.getByRole("button", { name: "Remove filter Lleida" }),
      );

      await waitFor(() =>
        expect(mockSearch).toHaveBeenLastCalledWith(
          "",
          { ...LLEIDA_MUSIC, city: null },
          0,
        ),
      );
      expect(
        screen.getByRole("button", { name: "Filters, 1 active" }),
      ).toBeTruthy();
    });

    it("clears every filter and goes back to the full list", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderSearch();
      await filterMusicInLleida(screen);
      await screen.findByText("Piano lessons");

      await fireEvent.press(screen.getByRole("button", { name: "Clear all" }));

      await waitFor(() =>
        expect(screen.getByText("Every activity")).toBeTruthy(),
      );
      expect(screen.getByRole("button", { name: "Filters" })).toBeTruthy();
    });

    it("keeps the filters when an activity is opened", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const onOpen = jest.fn();
      const screen = await renderSearch(onOpen);
      await filterMusicInLleida(screen);

      await fireEvent.press(await screen.findByLabelText("Open Piano lessons"));

      expect(onOpen).toHaveBeenCalledWith("r1");
      expect(
        screen.getByRole("button", { name: "Filters, 2 active" }),
      ).toBeTruthy();
      expect(screen.getByText("Piano lessons")).toBeTruthy();
    });

    it("opens the panel with the applied filters and closes it without changes", async () => {
      mockSearch.mockResolvedValue([]);
      const screen = await renderSearch();
      await filterMusicInLleida(screen);

      await fireEvent.press(
        screen.getByRole("button", { name: "Filters, 2 active" }),
      );
      expect(
        await screen.findByRole("button", { name: "City: Lleida" }),
      ).toBeTruthy();
      await fireEvent.press(
        screen.getByRole("button", { name: "Close filters" }),
      );

      expect(screen.queryByRole("header", { name: "Filters" })).toBeNull();
      expect(
        screen.getByRole("button", { name: "Filters, 2 active" }),
      ).toBeTruthy();
    });
  });

  describe("profile and categories", () => {
    it("saves a searched category as an interest of the customer", async () => {
      mockSearch.mockResolvedValue([]);
      const screen = await renderSearch();
      expect(mockSaveInterest).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByRole("checkbox", { name: "Music" }));

      await waitFor(() =>
        expect(mockSaveInterest).toHaveBeenCalledWith("music"),
      );
    });

    it("shows the section title", async () => {
      const screen = await renderSearch();

      expect(
        screen.getByRole("header", { name: "Discover activities" }),
      ).toBeTruthy();
    });

    it("filters by a category of the row and removes it on a second press", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderSearch();

      await fireEvent.press(screen.getByRole("checkbox", { name: "Music" }));

      await waitFor(() =>
        expect(mockSearch).toHaveBeenCalledWith(
          "",
          { ...NO_SEARCH_FILTERS, categories: ["music"] },
          0,
        ),
      );
      expect(
        screen.getByRole("button", { name: "Remove filter Music" }),
      ).toBeTruthy();

      await fireEvent.press(screen.getByRole("checkbox", { name: "Music" }));

      await waitFor(() =>
        expect(screen.getByText("Every activity")).toBeTruthy(),
      );
    });

    it("applies the ages of the profile as a filter the customer can remove", async () => {
      mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
      const screen = await renderWithQuery(
        <CatalogSearch
          onOpen={jest.fn()}
          profileAges={{ ageMin: 8, ageMax: 8 }}
        />,
      );

      await waitFor(() =>
        expect(mockSearch).toHaveBeenCalledWith(
          "",
          { ...NO_SEARCH_FILTERS, ageMin: 8, ageMax: 8 },
          0,
        ),
      );

      await fireEvent.press(
        screen.getByRole("button", { name: "Remove filter Age 8" }),
      );

      await waitFor(() =>
        expect(screen.getByText("Every activity")).toBeTruthy(),
      );
    });

    it("applies the ages again when the profile changes", async () => {
      mockSearch.mockResolvedValue([]);
      const screen = await render(
        <CatalogSearch
          onOpen={jest.fn()}
          profileAges={{ ageMin: 8, ageMax: 8 }}
        />,
        // rerender keeps the wrapper, so the query client stays the same
        { wrapper: createQueryClientWrapper(createTestQueryClient()) },
      );
      await screen.findByRole("button", { name: "Remove filter Age 8" });

      await screen.rerender(
        <CatalogSearch
          onOpen={jest.fn()}
          profileAges={{ ageMin: 18, ageMax: null }}
        />,
      );

      expect(
        await screen.findByRole("button", {
          name: "Remove filter From 18 years",
        }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Remove filter Age 8" }),
      ).toBeNull();
    });
  });
});

describe("CatalogSearch list header", () => {
  const HEADER = <Text>Recommended block</Text>;

  async function renderWithHeader() {
    const screen = await renderWithQuery(
      <CatalogSearch onOpen={jest.fn()} listHeader={HEADER} />,
    );
    await waitFor(() =>
      expect(screen.getByText("Every activity")).toBeTruthy(),
    );
    return screen;
  }

  it("shows it above the title of the full list", async () => {
    const screen = await renderWithHeader();

    expect(screen.getByText("Recommended block")).toBeTruthy();
    expect(
      screen.getByRole("header", { name: "Discover activities" }),
    ).toBeTruthy();
  });

  it("keeps it with filters, also while the results load", async () => {
    mockSearch.mockReturnValue(new Promise(() => {}));
    const screen = await renderWithHeader();

    await fireEvent.press(screen.getByRole("checkbox", { name: "Music" }));

    await waitFor(() => expect(mockSearch).toHaveBeenCalled());
    expect(screen.getByText("Recommended block")).toBeTruthy();
    expect(
      screen.getByRole("header", { name: "Discover activities" }),
    ).toBeTruthy();
  });

  it("hides it while a text is searched", async () => {
    mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
    const screen = await renderWithHeader();

    await type(screen, "piano");

    expect(await screen.findByText("Piano lessons")).toBeTruthy();
    expect(screen.queryByText("Recommended block")).toBeNull();
    expect(
      screen.getByRole("header", { name: "Discover activities" }),
    ).toBeTruthy();
  });
});

describe("CatalogSearch handle", () => {
  it("shows every activity for the age: clears the text and other filters", async () => {
    mockSearch.mockResolvedValue([result("r1", "Piano lessons")]);
    const ref = createRef<CatalogSearchHandle>();
    const screen = await renderWithQuery(
      <CatalogSearch
        ref={ref}
        onOpen={jest.fn()}
        profileAges={{ ageMin: 8, ageMax: 8 }}
      />,
    );
    await fireEvent.press(screen.getByRole("checkbox", { name: "Music" }));
    await type(screen, "piano");
    await waitFor(() =>
      expect(mockSearch).toHaveBeenLastCalledWith(
        "piano",
        { ...NO_SEARCH_FILTERS, ageMin: 8, ageMax: 8, categories: ["music"] },
        0,
      ),
    );

    await act(async () => {
      ref.current?.showAll();
    });

    expect(screen.getByLabelText("Search activities").props.value).toBe("");
    await waitFor(() =>
      expect(mockSearch).toHaveBeenLastCalledWith(
        "",
        { ...NO_SEARCH_FILTERS, ageMin: 8, ageMax: 8 },
        0,
      ),
    );
    expect(
      screen.getByRole("button", { name: "Remove filter Age 8" }),
    ).toBeTruthy();
  });

  it("puts the cursor in the search box", async () => {
    const focus = jest.spyOn(
      TextInput.prototype as unknown as { focus: () => void },
      "focus",
    );
    const ref = createRef<CatalogSearchHandle>();
    await renderWithQuery(<CatalogSearch ref={ref} onOpen={jest.fn()} />);

    await act(async () => {
      ref.current?.focusSearch();
    });

    expect(focus).toHaveBeenCalledTimes(1);
  });
});
