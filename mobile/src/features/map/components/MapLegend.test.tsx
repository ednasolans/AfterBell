import { render, screen } from "@testing-library/react-native";

import { MapLegend } from "./MapLegend";

describe("MapLegend", () => {
  it("explains the three colours of the markers", async () => {
    await render(<MapLegend />);

    expect(screen.getByLabelText("Map legend")).toBeTruthy();
    expect(screen.getByText("Activities")).toBeTruthy();
    expect(screen.getByText("Events")).toBeTruthy();
    expect(screen.getByText("Activities and events")).toBeTruthy();
  });
});
