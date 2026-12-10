import { fireEvent, render, screen } from "@testing-library/react-native";

import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchMarketplaceItem } from "../api/fetchMarketplaceItem";
import { toMarketplaceItemForm } from "../api/toMarketplaceItem";
import { updateMarketplaceItem } from "../api/updateMarketplaceItem";
import { EditMarketplaceItem } from "./EditMarketplaceItem";

jest.mock("../api/generateListingFromPhoto", () => ({
  generateListingFromPhoto: jest.fn(),
}));
jest.mock("../api/removePhotoBackground", () => ({
  photoWithoutBackground: jest.fn(),
}));

jest.mock("../api/fetchMarketplaceItem", () => ({
  fetchMarketplaceItem: jest.fn(),
}));
jest.mock("../api/updateMarketplaceItem", () => ({
  updateMarketplaceItem: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (_bucket: string, path: string) => `https://cdn.test/${path}`,
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));
jest.mock("@/lib/photoPicker", () => ({
  pickFromLibrary: jest.fn(),
  takePhoto: jest.fn(),
}));
jest.mock("@/lib/useCategories", () => ({
  useCategories: () => ({ data: [{ name: "football", type: "collective" }] }),
}));

async function renderEdit(onSaved = jest.fn()) {
  await render(<EditMarketplaceItem id="item-1" onSaved={onSaved} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
  return onSaved;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("EditMarketplaceItem", () => {
  it("shows the loading view and then the form with the saved item", async () => {
    jest.mocked(fetchMarketplaceItem).mockResolvedValue(MARKETPLACE_ITEM);
    await renderEdit();

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
    expect(await screen.findByDisplayValue("Football shirt")).toBeOnTheScreen();
    expect(fetchMarketplaceItem).toHaveBeenCalledWith("item-1");
  });

  it("shows an error and loads again when retrying", async () => {
    jest.mocked(fetchMarketplaceItem).mockRejectedValue(new Error("failed"));
    await renderEdit();

    expect(
      await screen.findByText("The item could not be loaded."),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(fetchMarketplaceItem).toHaveBeenCalledTimes(2);
  });

  it("saves the changes with the previous photos and reports it", async () => {
    jest.mocked(fetchMarketplaceItem).mockResolvedValue(MARKETPLACE_ITEM);
    jest.mocked(updateMarketplaceItem).mockResolvedValue(undefined);
    const onSaved = await renderEdit();
    await screen.findByDisplayValue("Football shirt");

    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));

    expect(updateMarketplaceItem).toHaveBeenCalledWith(
      {
        id: "item-1",
        form: toMarketplaceItemForm(MARKETPLACE_ITEM),
        previousPhotos: MARKETPLACE_ITEM.photos,
      },
      expect.anything(),
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});
