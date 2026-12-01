import { render, screen } from "@testing-library/react-native";

import { BrandTitle } from "./BrandTitle";

describe("BrandTitle", () => {
  it("shows the name of the app", async () => {
    await render(<BrandTitle />);

    expect(screen.getByText("AfterBell")).toBeOnTheScreen();
  });
});
