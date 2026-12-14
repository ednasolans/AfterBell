import { fireEvent, render, screen } from "@testing-library/react-native";

import { useTheme } from "@/theme/ThemeProvider";

import { ThemeSelector } from "./ThemeSelector";

jest.mock("@/theme/ThemeProvider", () => {
  const { lightColors } = jest.requireActual("@/theme/palettes");
  return {
    useTheme: jest.fn(() => ({
      colors: lightColors,
      scheme: "light",
      preference: "system",
      setPreference: mockSetPreference,
    })),
  };
});

const mockSetPreference = jest.fn();

describe("ThemeSelector", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetPreference.mockResolvedValue(undefined);
  });

  it("shows the three options and marks the current one", async () => {
    await render(<ThemeSelector />);

    expect(screen.getByRole("header", { name: "Appearance" })).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Same as the phone", checked: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Light", checked: false }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Dark", checked: false }),
    ).toBeTruthy();
    expect(useTheme).toHaveBeenCalled();
  });

  it("saves the chosen option", async () => {
    await render(<ThemeSelector />);

    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));

    expect(mockSetPreference).toHaveBeenCalledWith("dark");
  });
});
