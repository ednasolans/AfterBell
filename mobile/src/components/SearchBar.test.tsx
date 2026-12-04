import { fireEvent, render, screen } from "@testing-library/react-native";

import { SearchBar } from "./SearchBar";

async function renderBar(value = "") {
  const handlers = {
    onChangeText: jest.fn(),
    onSubmit: jest.fn(),
    onClear: jest.fn(),
  };
  await render(
    <SearchBar
      value={value}
      placeholder="Search things"
      accessibilityLabel="Search things box"
      {...handlers}
    />,
  );
  return handlers;
}

describe("SearchBar", () => {
  it("shows the placeholder and the accessibility label it receives", async () => {
    await renderBar();

    expect(screen.getByPlaceholderText("Search things")).toBeOnTheScreen();
    expect(screen.getByLabelText("Search things box")).toBeOnTheScreen();
  });

  it("reports the typed text", async () => {
    const { onChangeText } = await renderBar();

    await fireEvent.changeText(
      screen.getByLabelText("Search things box"),
      "ab",
    );

    expect(onChangeText).toHaveBeenCalledWith("ab");
  });

  it("submits with the keyboard's search key", async () => {
    const { onSubmit } = await renderBar("ab");

    await fireEvent(
      screen.getByLabelText("Search things box"),
      "submitEditing",
    );

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("has no clear button while the text is empty", async () => {
    await renderBar();

    expect(
      screen.queryByRole("button", { name: "Clear search" }),
    ).not.toBeOnTheScreen();
  });

  it("clears the text with the clear button", async () => {
    const { onClear } = await renderBar("ab");

    await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
