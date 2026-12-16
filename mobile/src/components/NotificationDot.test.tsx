import { render, screen } from "@testing-library/react-native";

import { lightColors } from "@/theme/palettes";

import { NOTIFICATION_DOT_TEST_ID, NotificationDot } from "./NotificationDot";

describe("NotificationDot", () => {
  it("draws a red dot that screen readers skip", async () => {
    await render(<NotificationDot style={{ position: "absolute" }} />);

    const dot = screen.getByTestId(NOTIFICATION_DOT_TEST_ID);
    expect(dot).toHaveStyle({
      backgroundColor: lightColors.danger,
      position: "absolute",
    });
    expect(dot.props.accessible).toBe(false);
  });
});
