import { render } from "@testing-library/react-native";
import { StatusBar } from "expo-status-bar";

import { useTheme } from "./ThemeProvider";
import { ThemedStatusBar } from "./ThemedStatusBar";

jest.mock("expo-status-bar", () => ({ StatusBar: jest.fn(() => null) }));
jest.mock("./ThemeProvider", () => ({ useTheme: jest.fn() }));

const mockedStatusBar = jest.mocked(StatusBar);
const mockedUseTheme = jest.mocked(useTheme);

describe("ThemedStatusBar", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ["dark", "light"],
    ["light", "dark"],
  ] as const)("on a %s theme uses %s icons", async (scheme, style) => {
    mockedUseTheme.mockReturnValue({ scheme } as ReturnType<typeof useTheme>);

    await render(<ThemedStatusBar />);

    expect(mockedStatusBar.mock.calls[0][0]).toEqual({ style });
  });
});
