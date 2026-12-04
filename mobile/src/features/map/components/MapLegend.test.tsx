import { act, render, screen } from "@testing-library/react-native";

import { i18n } from "@/lib/i18n/i18n";

import { MapLegend } from "./MapLegend";

describe("MapLegend", () => {
  afterEach(async () => {
    await act(() => i18n.changeLanguage("en"));
  });

  it("explains the three colours of the markers", async () => {
    await render(<MapLegend />);

    expect(screen.getByLabelText("Map legend")).toBeTruthy();
    expect(screen.getByText("Activities")).toBeTruthy();
    expect(screen.getByText("Events")).toBeTruthy();
    expect(screen.getByText("Activities and events")).toBeTruthy();
  });

  it("follows the language of the interface", async () => {
    await render(<MapLegend />);
    await act(() => i18n.changeLanguage("es"));

    expect(screen.getByLabelText("Leyenda del mapa")).toBeTruthy();
    expect(screen.getByText("Actividades y eventos")).toBeTruthy();
  });
});
