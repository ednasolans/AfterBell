import { fireEvent, render, screen } from "@testing-library/react-native";

import {
  makeAiRecommendation,
  makeRecommendation,
} from "@/test-utils/recommendationFixtures";

import { RecommendationCard } from "./RecommendationCard";

describe("RecommendationCard", () => {
  it("shows the reason written by the AI", async () => {
    await render(
      <RecommendationCard
        recommendation={makeAiRecommendation({ reason: "Close to home." })}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByText("Close to home.")).toBeOnTheScreen();
    expect(screen.getByText("Suitable for Marc")).toBeOnTheScreen();
  });

  it.each([null, undefined])(
    "shows no reason when it is %s",
    async (reason) => {
      await render(
        <RecommendationCard
          recommendation={{ ...makeRecommendation(), reason }}
          onOpen={jest.fn()}
        />,
      );
      expect(screen.getByText("Swimming for kids")).toBeOnTheScreen();
      expect(screen.queryByText("Close to home.")).not.toBeOnTheScreen();
    },
  );

  it("opens the activity", async () => {
    const onOpen = jest.fn();
    await render(
      <RecommendationCard
        recommendation={makeAiRecommendation()}
        onOpen={onOpen}
      />,
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Open Swimming for kids" }),
    );
    expect(onOpen).toHaveBeenCalledWith("activity-1");
  });
});
