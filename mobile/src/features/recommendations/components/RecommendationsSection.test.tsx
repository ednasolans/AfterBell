import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { recommendationKeys } from "@/lib/recommendationKeys";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";
import {
  makeAiRecommendation,
  makeAiResult,
  makeRecommendationActions,
} from "@/test-utils/recommendationFixtures";
import { ACTIVITY } from "@/test-utils/activityFixtures";

import { fetchAiRecommendations } from "../api/fetchAiRecommendations";
import { RecommendationsSection } from "./RecommendationsSection";

jest.mock("@/lib/activityRatings", () => ({
  fetchActivityRatings: jest.fn().mockResolvedValue(new Map()),
}));

jest.mock("../api/fetchAiRecommendations", () => ({
  fetchAiRecommendations: jest.fn(),
}));

const fetchMock = jest.mocked(fetchAiRecommendations);

const SECOND = makeAiRecommendation({
  reason: "Fits both of you.",
  activity: { ...ACTIVITY, id: "activity-2", title: "Chess club" },
  matchedProfiles: [
    { id: "profile-1", firstName: "Marc" },
    { id: "profile-2", firstName: "Laia" },
  ],
});

async function renderSection(
  client = createTestQueryClient(),
  profileReady = true,
) {
  const onOpen = jest.fn();
  const onSeeAll = jest.fn();
  const actions = makeRecommendationActions();
  await render(
    <RecommendationsSection
      profileId="profile-2"
      profileReady={profileReady}
      onOpen={onOpen}
      onSeeAll={onSeeAll}
      actions={actions}
    />,
    {
      wrapper: createQueryClientWrapper(client),
    },
  );
  return { onOpen, onSeeAll, actions, client };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("RecommendationsSection", () => {
  it("shows a spinner under the title while it loads", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    await renderSection();

    expect(
      screen.getByRole("header", { name: "Recommended for you" }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Loading recommendations")).toBeOnTheScreen();
  });

  it("waits for the active profile before asking", async () => {
    await renderSection(createTestQueryClient(), false);

    expect(screen.getByLabelText("Loading recommendations")).toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks in the order of the active profile", async () => {
    fetchMock.mockResolvedValue(makeAiResult());
    await renderSection();

    expect(await screen.findByText("Swimming for kids")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledWith("profile-2", "en");
  });

  it("shows the recommendations with the profiles they fit", async () => {
    fetchMock.mockResolvedValue(
      makeAiResult({ recommendations: [makeAiRecommendation(), SECOND] }),
    );
    await renderSection();

    expect(await screen.findByText("Swimming for kids")).toBeOnTheScreen();
    expect(screen.getByText("Suitable for Marc")).toBeOnTheScreen();
    expect(screen.getByText("Chess club")).toBeOnTheScreen();
    expect(screen.getByText("Suitable for Marc, Laia")).toBeOnTheScreen();
    expect(screen.getAllByText("Pool club")).toHaveLength(2);
  });

  it("shows the reason of each recommendation and the AI label", async () => {
    fetchMock.mockResolvedValue(
      makeAiResult({
        recommendations: [makeAiRecommendation(), SECOND],
      }),
    );
    await renderSection();

    expect(await screen.findByText("Close to home.")).toBeOnTheScreen();
    expect(screen.getByText("Fits both of you.")).toBeOnTheScreen();
    expect(screen.getByText("AI")).toBeOnTheScreen();
  });

  it("shows the list with no reasons and no AI label when it comes from the rules", async () => {
    fetchMock.mockResolvedValue(
      makeAiResult({
        source: "rules",
        recommendations: [makeAiRecommendation({ reason: null })],
      }),
    );
    await renderSection();

    expect(await screen.findByText("Swimming for kids")).toBeOnTheScreen();
    expect(screen.queryByText("AI")).not.toBeOnTheScreen();
    expect(screen.queryByText("Close to home.")).not.toBeOnTheScreen();
  });

  it("hides the section when there is nothing to show", async () => {
    fetchMock.mockResolvedValue(makeAiResult({ recommendations: [] }));
    await renderSection();

    await waitFor(() =>
      expect(
        screen.queryByLabelText("Loading recommendations"),
      ).not.toBeOnTheScreen(),
    );
    expect(
      screen.queryByRole("header", { name: "Recommended for you" }),
    ).not.toBeOnTheScreen();
  });

  it("opens the detail of a recommendation", async () => {
    fetchMock.mockResolvedValue(makeAiResult());
    const { onOpen } = await renderSection();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Open Swimming for kids" }),
    );
    expect(onOpen).toHaveBeenCalledWith("activity-1");
  });

  it("opens every recommendation", async () => {
    fetchMock.mockResolvedValue(makeAiResult());
    const { onSeeAll } = await renderSection();

    await fireEvent.press(
      await screen.findByRole("button", { name: "See all recommendations" }),
    );
    expect(onSeeAll).toHaveBeenCalledTimes(1);
  });

  it("shows an error and loads again when asked", async () => {
    fetchMock.mockRejectedValueOnce(new Error("boom"));
    fetchMock.mockResolvedValueOnce(makeAiResult());
    await renderSection();

    expect(
      await screen.findByText("Your recommendations could not be loaded."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Swimming for kids")).toBeOnTheScreen();
  });

  it.each([
    ["NO_CITY", "Set your town", "setTown"],
    ["NO_PROFILES", "Add a profile", "addProfile"],
    ["INCOMPLETE_PROFILES", "Add interests", "completeProfile"],
    ["NO_MATCHES", "Search activities", "searchActivities"],
  ] as const)(
    "%s: says why under the title and leads to the right place",
    async (status, button, action) => {
      fetchMock.mockResolvedValue(
        makeAiResult({ status, recommendations: [] }),
      );
      const { actions } = await renderSection();

      const actionButton = await screen.findByRole("button", { name: button });
      expect(
        screen.getByRole("header", { name: "Recommended for you" }),
      ).toBeOnTheScreen();
      expect(
        screen.queryByRole("button", { name: "See all recommendations" }),
      ).not.toBeOnTheScreen();
      await fireEvent.press(actionButton);
      expect(actions[action]).toHaveBeenCalledTimes(1);
    },
  );

  it("shows the recommendations once the missing data is completed", async () => {
    fetchMock
      .mockResolvedValueOnce(
        makeAiResult({ status: "NO_PROFILES", recommendations: [] }),
      )
      .mockResolvedValueOnce(makeAiResult());
    const { client } = await renderSection();
    expect(
      await screen.findByRole("button", { name: "Add a profile" }),
    ).toBeOnTheScreen();

    // What saving a family profile or the town does on success
    await act(() =>
      client.invalidateQueries({ queryKey: recommendationKeys.all }),
    );

    expect(await screen.findByText("Swimming for kids")).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Add a profile" }),
    ).not.toBeOnTheScreen();
  });

  it("shows the new recommendations when the family data changes", async () => {
    fetchMock
      .mockResolvedValueOnce(makeAiResult())
      .mockResolvedValueOnce(makeAiResult({ recommendations: [SECOND] }));
    const { client } = await renderSection();
    expect(await screen.findByText("Swimming for kids")).toBeOnTheScreen();

    // What the family profile and town mutations do on success
    await act(() =>
      client.invalidateQueries({ queryKey: recommendationKeys.all }),
    );

    expect(await screen.findByText("Chess club")).toBeOnTheScreen();
    expect(screen.queryByText("Swimming for kids")).not.toBeOnTheScreen();
  });
});
