import { render, screen } from "@testing-library/react-native";

import { AiLabel } from "./AiLabel";

describe("AiLabel", () => {
  it("shows the text it receives", async () => {
    await render(<AiLabel text="AI summary" />);
    expect(screen.getByText("AI summary")).toBeOnTheScreen();
  });
});
