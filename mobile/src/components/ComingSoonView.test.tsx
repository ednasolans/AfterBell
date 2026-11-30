import { render, screen } from "@testing-library/react-native";

import { ComingSoonView } from "./ComingSoonView";

describe("ComingSoonView", () => {
  it("shows the title as a header and tells that it is coming soon", async () => {
    await render(<ComingSoonView title="Some section" />);

    expect(
      screen.getByRole("header", { name: "Some section" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Coming soon")).toBeOnTheScreen();
  });
});
