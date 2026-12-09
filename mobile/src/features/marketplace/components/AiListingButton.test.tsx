import { fireEvent, render, screen } from "@testing-library/react-native";

import { generateListingFromPhoto } from "../api/generateListingFromPhoto";
import { AiListingButton } from "./AiListingButton";

jest.mock("../api/generateListingFromPhoto", () => ({
  generateListingFromPhoto: jest.fn(),
}));

const PHOTO = { kind: "new", uri: "file:///photo.jpg", mimeType: "image/jpeg" } as const;
const LISTING = {
  title: "Football boots",
  description: "Black boots with studs.",
  type: "footwear",
  category: "football",
} as const;

async function pressButton() {
  const onSuggestion = jest.fn();
  await render(<AiListingButton photo={PHOTO} onSuggestion={onSuggestion} />);
  await fireEvent.press(screen.getByText("Fill in with AI from the photo"));
  return onSuggestion;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("AiListingButton", () => {
  it("fills the form with the suggestion and asks to review it", async () => {
    jest.mocked(generateListingFromPhoto).mockResolvedValue({ status: "READY", listing: LISTING });

    const onSuggestion = await pressButton();

    expect(generateListingFromPhoto).toHaveBeenCalledWith(PHOTO, "en");
    expect(onSuggestion).toHaveBeenCalledWith(LISTING);
    expect(await screen.findByText(/Check them before publishing/)).toBeOnTheScreen();
  });

  it.each([
    ["NOT_RECOGNISED", /could not be recognised/],
    ["RATE_LIMITED", /used the AI many times/],
    ["UNAVAILABLE", /not available now/],
  ] as const)("does not fill anything when it is %s", async (status, message) => {
    jest.mocked(generateListingFromPhoto).mockResolvedValue({ status });

    const onSuggestion = await pressButton();

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(onSuggestion).not.toHaveBeenCalled();
  });

  it("says the AI is not available when reading the photo fails", async () => {
    jest.mocked(generateListingFromPhoto).mockRejectedValue(new Error("no file"));

    const onSuggestion = await pressButton();

    expect(await screen.findByText(/not available now/)).toBeOnTheScreen();
    expect(onSuggestion).not.toHaveBeenCalled();
  });
});