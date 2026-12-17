import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import { i18n } from "@/lib/i18n/i18n";
import { formatDate } from "@/lib/dates";

import {
  makeActivity,
  makeCatalogActivity,
  makeProvider,
  renderWithQuery,
  TEST_PROFILE_ID,
} from "../testFixtures";
import { fetchProviderTranslation } from "../api/fetchProviderTranslation";
import { type CatalogActivityDetail as Detail } from "../types";
import { CatalogActivityDetail } from "./CatalogActivityDetail";
import { fetchActivityRatings } from "@/lib/activityRatings";
import { ACTIVITY_IMAGES } from "@/lib/activityVisuals";

const mockFetch = jest.fn();

jest.mock("@/lib/activityRatings", () => ({
  fetchActivityRatings: jest.fn().mockResolvedValue(new Map()),
}));

jest.mock("../api/fetchProviderTranslation", () => ({
  fetchProviderTranslation: jest.fn().mockResolvedValue(null),
}));

jest.mock("../api/fetchCatalogActivity", () => ({
  fetchCatalogActivity: (id: string) => mockFetch(id),
}));

const mockAddFavourite = jest.fn();
const mockRemoveFavourite = jest.fn();

jest.mock("../api/addFavourite", () => ({
  addFavourite: (target: unknown) => mockAddFavourite(target),
}));
jest.mock("../api/removeFavourite", () => ({
  removeFavourite: (target: unknown) => mockRemoveFavourite(target),
}));

function makeDetail(overrides: Partial<Detail> = {}): Detail {
  return {
    ...makeCatalogActivity(),
    address: "Main Street 1, Lleida",
    enrolledCount: 3,
    ...overrides,
  };
}

describe("CatalogActivityDetail", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("shows all the fields of the activity and the provider profile", async () => {
    const detail = makeDetail();
    mockFetch.mockResolvedValue(detail);

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("Saturday workshop")).toBeTruthy());
    expect(mockFetch).toHaveBeenCalledWith("a1");
    expect(getByText("Fun for everyone")).toBeTruthy();
    expect(getByText("7-9, 10-12")).toBeTruthy();
    expect(getByText("Monday 17:00–18:00")).toBeTruthy();
    expect(getByText("15 € per month")).toBeTruthy();
    expect(getByText("Main Street 1, Lleida")).toBeTruthy();
    expect(getByText("Sports Club")).toBeTruthy();
    expect(getByText(detail.provider.headline)).toBeTruthy();
    expect(getByText(detail.provider.description)).toBeTruthy();
    expect(getByText("club@example.com")).toBeTruthy();
    expect(getByText("600000000")).toBeTruthy();
    expect(getByText("https://club.example.com")).toBeTruthy();
  });

  it("updates the approved description when the active language changes", async () => {
    const detail = makeDetail();
    mockFetch.mockResolvedValue(detail);
    jest
      .mocked(fetchProviderTranslation)
      .mockImplementation(async (_id, _source, locale) =>
        locale === "ca" ? "L’escola ofereix classes de piano." : null,
      );

    const { findByText, unmount } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );
    try {
      expect(await findByText(detail.provider.description)).toBeTruthy();
      await act(() => i18n.changeLanguage("ca"));
      expect(
        await findByText("L’escola ofereix classes de piano."),
      ).toBeTruthy();
      expect(fetchProviderTranslation).toHaveBeenLastCalledWith(
        detail.provider.id,
        detail.provider.description,
        "ca",
        expect.anything(),
      );
    } finally {
      await unmount();
      await i18n.changeLanguage("en");
      jest.mocked(fetchProviderTranslation).mockResolvedValue(null);
    }
  });

  it("shows tutoring and the saved language levels in the activity detail", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({
        activity: makeActivity({
          category: "language",
          isTutor: true,
          languages: [
            { language: "English", level: "B1" },
            { language: "Catalan", level: "C1" },
          ],
        }),
      }),
    );

    const { findByText, getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("Private tutoring")).toBeTruthy();
    expect(getByText("English (B1), Catalan (C1)")).toBeTruthy();
  });

  it("shows the label and the dates of a temporary activity", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({
        activity: makeActivity({
          type: "temporary",
          startDate: "2099-07-01",
          endDate: "2099-07-15",
        }),
      }),
    );

    const { getByText, queryByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("Temporary activity")).toBeTruthy());
    expect(
      getByText(`${formatDate("2099-07-01")} – ${formatDate("2099-07-15")}`),
    ).toBeTruthy();
    expect(queryByText("This activity has finished")).toBeNull();
  });

  it("shows no dates on a whole-year activity", async () => {
    mockFetch.mockResolvedValue(makeDetail());

    const { getByText, queryByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("Saturday workshop")).toBeTruthy());
    expect(queryByText("Dates")).toBeNull();
    expect(queryByText("Temporary activity")).toBeNull();
  });

  it("marks an activity that has finished", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({
        activity: makeActivity({
          type: "temporary",
          startDate: "2020-07-01",
          endDate: "2020-07-15",
        }),
      }),
    );

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() =>
      expect(getByText("This activity has finished")).toBeTruthy(),
    );
  });

  it("shows how many people are enrolled", async () => {
    mockFetch.mockResolvedValue(makeDetail());

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("3 of 20")).toBeTruthy());
    expect(getByText("Places left")).toBeTruthy();
    expect(getByText("17")).toBeTruthy();
  });

  it("shows the content added under the activity", async () => {
    mockFetch.mockResolvedValue(makeDetail());

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail
        id="a1"
        renderFooter={(detail) => (
          <Text>{`Footer of ${detail.activity.id}`}</Text>
        )}
      />,
    );

    await waitFor(() => expect(getByText("Footer of a1")).toBeTruthy());
  });

  it("shows 0 when nobody is enrolled", async () => {
    mockFetch.mockResolvedValue(makeDetail({ enrolledCount: 0 }));

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("0 of 20")).toBeTruthy());
  });

  it("shows the counter without a maximum when there is no limit", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({ activity: makeActivity({ maxParticipants: null }) }),
    );

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("3 (no limit)")).toBeTruthy());
  });

  it("hides the counter when it could not be read", async () => {
    mockFetch.mockResolvedValue(makeDetail({ enrolledCount: null }));

    const { getByText, queryByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("Saturday workshop")).toBeTruthy());
    expect(queryByText("Enrolled")).toBeNull();
  });

  it("leaves out the parts that are not available", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({
        activity: makeActivity({
          description: null,
          schedule: [],
        }),
        address: null,
        provider: makeProvider({
          contact: {
            name: "Sports Club",
            email: null,
            phoneNumber: null,
            website: null,
          },
        }),
      }),
    );

    const { getByText, queryByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("Sports Club")).toBeTruthy());
    expect(queryByText("Fun for everyone")).toBeNull();
    expect(queryByText("Schedule")).toBeNull();
    expect(queryByText("Dates")).toBeNull();
    expect(queryByText("Address")).toBeNull();
    expect(queryByText("Email")).toBeNull();
    expect(queryByText("Phone")).toBeNull();
    expect(queryByText("Website")).toBeNull();
  });

  it("shows the approved profile when the provider has no contact details", async () => {
    const provider = makeProvider({ contact: null });
    mockFetch.mockResolvedValue(makeDetail({ provider }));

    const { getByText, queryByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText(provider.headline)).toBeTruthy());
    expect(getByText(provider.description)).toBeTruthy();
    expect(queryByText("Sports Club")).toBeNull();
    expect(queryByText("Email")).toBeNull();
  });

  it("shows the label of the category, also for new categories", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({ activity: makeActivity({ category: "board_games" }) }),
    );

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() => expect(getByText("Board games")).toBeTruthy());
  });

  it("says so when the activity does not exist anymore", async () => {
    mockFetch.mockResolvedValue(null);

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() =>
      expect(getByText("This activity is no longer available.")).toBeTruthy(),
    );
  });

  it("shows an error message when the activity cannot be loaded", async () => {
    mockFetch.mockRejectedValue(new Error("boom"));

    const { getByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await waitFor(() =>
      expect(getByText("The activity could not be loaded.")).toBeTruthy(),
    );
  });
  it.each(["2099-07-01", "2099-07-15"])(
    "opens existing event details with dates through %s and no weekly schedule",
    async (endDate) => {
      mockFetch.mockResolvedValue(
        makeDetail({
          activity: makeActivity({
            id: "event-1",
            type: "event",
            startDate: "2099-07-01",
            endDate,
            schedule: [],
          }),
        }),
      );

      const { findByText, queryByText } = await renderWithQuery(
        <CatalogActivityDetail id="event-1" />,
      );
      const expected =
        endDate === "2099-07-01"
          ? formatDate(endDate)
          : `${formatDate("2099-07-01")} – ${formatDate(endDate)}`;

      expect(await findByText(expected)).toBeOnTheScreen();
      expect(mockFetch).toHaveBeenCalledWith("event-1");
      expect(queryByText("Schedule")).not.toBeOnTheScreen();
    },
  );

  it("shows a full heart when the activity is a favourite, and removes it", async () => {
    mockFetch.mockResolvedValue(makeDetail({ isFavourite: true }));
    mockRemoveFavourite.mockResolvedValue(undefined);

    const { findByLabelText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    await fireEvent.press(
      await findByLabelText("Remove Saturday workshop from favourites"),
    );

    expect(mockRemoveFavourite).toHaveBeenCalledWith({
      familyProfileId: TEST_PROFILE_ID,
      activityId: "a1",
    });
    expect(
      await findByLabelText("Save Saturday workshop in favourites"),
    ).toBeTruthy();
  });

  it("shows the average rating under the title", async () => {
    mockFetch.mockResolvedValue(makeDetail());
    jest
      .mocked(fetchActivityRatings)
      .mockResolvedValue(
        new Map([["a1", { averageRating: 4.3, reviewCount: 12 }]]),
      );

    const { findByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("4,3 · 12 reviews")).toBeTruthy();
  });
  it("shows the photo of the category at the top, with the category", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({ activity: makeActivity({ category: "music" }) }),
    );

    const { findByText, getByTestId } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("Music")).toBeTruthy();
    expect(getByTestId("activity-photo").props.source).toEqual([
      { uri: ACTIVITY_IMAGES.music },
    ]);
  });

  it("shows the photo chosen by the provider instead of the category image", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({
        activity: makeActivity({
          category: "music",
          photoPath: "p1/photo-1.jpg",
        }),
      }),
    );

    const { findByText, getByTestId } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("Music")).toBeTruthy();
    const [{ uri }] = getByTestId("activity-photo").props.source;
    expect(uri).toContain("activity-photos/p1/photo-1.jpg");
  });

  it("uses the default photo for a category added later", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({ activity: makeActivity({ category: "board_games" }) }),
    );

    const { findByText, getByTestId } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("Board games")).toBeTruthy();
    expect(getByTestId("activity-photo").props.source).toEqual([
      { uri: ACTIVITY_IMAGES.other },
    ]);
  });

  it("marks an event with a tag", async () => {
    mockFetch.mockResolvedValue(
      makeDetail({
        activity: makeActivity({
          type: "event",
          startDate: "2099-07-01",
          endDate: "2099-07-01",
          schedule: [],
        }),
      }),
    );

    const { findByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("Event")).toBeTruthy();
  });

  it("shows no tags on a whole-year activity that is still open", async () => {
    mockFetch.mockResolvedValue(makeDetail());

    const { findByText, queryByText } = await renderWithQuery(
      <CatalogActivityDetail id="a1" />,
    );

    expect(await findByText("Saturday workshop")).toBeTruthy();
    expect(queryByText("Event")).toBeNull();
    expect(queryByText("Private tutoring")).toBeNull();
    expect(queryByText("This activity has finished")).toBeNull();
  });
});
