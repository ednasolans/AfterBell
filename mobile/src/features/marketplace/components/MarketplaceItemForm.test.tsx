import { fireEvent, render, screen } from "@testing-library/react-native";

import { VALID_MARKETPLACE_ITEM_FORM } from "@/test-utils/marketplaceItemFixtures";

import { pickFromLibrary } from "@/lib/photoPicker";

import { photoWithoutBackground } from "../api/removePhotoBackground";
import { MarketplaceItemForm } from "./MarketplaceItemForm";

jest.mock("../api/generateListingFromPhoto", () => ({
  generateListingFromPhoto: jest.fn(),
}));
jest.mock("../api/removePhotoBackground", () => ({
  photoWithoutBackground: jest.fn(),
}));

jest.mock("@/lib/photoPicker", () => ({
  pickFromLibrary: jest.fn(),
  takePhoto: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (_bucket: string, path: string) => `https://cdn.test/${path}`,
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));
jest.mock("@/lib/useCategories", () => ({
  useCategories: () => ({
    data: [
      { name: "football", type: "collective" },
      { name: "swimming", type: "individual" },
    ],
  }),
}));

type Props = Partial<React.ComponentProps<typeof MarketplaceItemForm>>;

async function renderForm(props: Props = {}) {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  const onSaved = jest.fn();
  await render(
    <MarketplaceItemForm
      submitLabel="Publish item"
      onSubmit={onSubmit}
      isSaving={false}
      saveError={null}
      onSaved={onSaved}
      {...props}
    />,
  );
  return { onSubmit, onSaved };
}

async function chooseType(label: string) {
  await fireEvent.press(
    screen.getByRole("button", { name: "Type: Choose a type" }),
  );
  await fireEvent.press(screen.getByRole("radio", { name: new RegExp(label) }));
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("MarketplaceItemForm", () => {
  it("shows a title to create and another to edit", async () => {
    await renderForm();
    expect(
      screen.getByRole("header", { name: "Sell an item" }),
    ).toBeOnTheScreen();
  });

  it("shows the title to edit when it has initial values", async () => {
    await renderForm({ initialForm: VALID_MARKETPLACE_ITEM_FORM });
    expect(
      screen.getByRole("header", { name: "Edit your item" }),
    ).toBeOnTheScreen();
  });

  it("asks for the size that depends on the type", async () => {
    await renderForm();
    expect(screen.queryByLabelText("Shoe size (EU)")).toBeNull();
    expect(screen.queryByText("Clothing size")).toBeNull();

    await chooseType("Clothing");
    expect(screen.getByText("Clothing size")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Shoe size (EU)")).toBeNull();

    await fireEvent.press(
      screen.getByRole("button", { name: "Type: Clothing" }),
    );
    await fireEvent.press(screen.getByRole("radio", { name: /Footwear/ }));
    expect(screen.getByLabelText("Shoe size (EU)")).toBeOnTheScreen();
    expect(screen.queryByText("Clothing size")).toBeNull();
  });

  it("shows the errors and does not save an empty form", async () => {
    const { onSubmit, onSaved } = await renderForm();

    await fireEvent.press(screen.getByRole("button", { name: "Publish item" }));

    expect(screen.getByText("Enter the title of the item")).toBeOnTheScreen();
    expect(screen.getByText("Add at least one photo")).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("saves a valid item and reports it", async () => {
    const { onSubmit, onSaved } = await renderForm({
      initialForm: VALID_MARKETPLACE_ITEM_FORM,
    });

    await fireEvent.press(screen.getByRole("button", { name: "Publish item" }));

    expect(onSubmit).toHaveBeenCalledWith(VALID_MARKETPLACE_ITEM_FORM);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("does not report a save that failed", async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error("failed"));
    const { onSaved } = await renderForm({
      initialForm: VALID_MARKETPLACE_ITEM_FORM,
      onSubmit,
    });

    await fireEvent.press(screen.getByRole("button", { name: "Publish item" }));

    expect(onSaved).not.toHaveBeenCalled();
  });

  it("hides the details of an unknown save error", async () => {
    await renderForm({ saveError: new Error("permission denied") });

    expect(
      screen.getByText("The item could not be saved. Please try again."),
    ).toBeOnTheScreen();
  });

  it("saves an item filled in from scratch", async () => {
    jest.mocked(pickFromLibrary).mockResolvedValue({
      photos: [
        { kind: "new", uri: "file:///boots.jpg", mimeType: "image/jpeg" },
      ],
      message: null,
    });
    const { onSubmit, onSaved } = await renderForm();

    await fireEvent.press(
      screen.getByRole("button", { name: "Choose photos" }),
    );
    await fireEvent.changeText(
      screen.getByLabelText("Title"),
      "Football boots",
    );
    await fireEvent.changeText(
      screen.getByLabelText("Description"),
      "Almost new",
    );
    await fireEvent.changeText(screen.getByLabelText("Price (€)"), "9,50");
    await fireEvent.press(
      screen.getByRole("button", { name: "Category: Choose a category" }),
    );
    await fireEvent.press(screen.getByRole("radio", { name: /Football/ }));
    await chooseType("Footwear");
    await fireEvent.changeText(screen.getByLabelText("Shoe size (EU)"), "38");
    await fireEvent.press(screen.getByRole("button", { name: "Publish item" }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: "Football boots",
      description: "Almost new",
      price: 9.5,
      category: "football",
      type: "footwear",
      clothingSize: null,
      shoeSize: 38,
      photos: [
        { kind: "new", uri: "file:///boots.jpg", mimeType: "image/jpeg" },
      ],
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("offers to remove the background of a new photo", async () => {
    const photo = {
      kind: "new",
      uri: "file:///boots.jpg",
      mimeType: "image/jpeg",
    } as const;
    jest
      .mocked(pickFromLibrary)
      .mockResolvedValue({ photos: [photo], message: null });
    jest.mocked(photoWithoutBackground).mockResolvedValue({
      photo: {
        kind: "new",
        uri: "data:image/png;base64,cG5n",
        mimeType: "image/png",
      },
    });
    await renderForm();

    await fireEvent.press(
      screen.getByRole("button", { name: "Choose photos" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Remove the background of photo 1" }),
    );

    expect(photoWithoutBackground).toHaveBeenCalledWith(photo);
    expect(
      await screen.findByRole("button", {
        name: "Restore the original photo 1",
      }),
    ).toBeOnTheScreen();
  });

  it("lets the user choose a clothing size", async () => {
    const { onSubmit } = await renderForm({
      initialForm: { ...VALID_MARKETPLACE_ITEM_FORM, clothingSize: null },
    });

    await fireEvent.press(
      screen.getByRole("button", { name: "Clothing size: Choose a size" }),
    );
    await fireEvent.press(screen.getByRole("radio", { name: /10 years/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Publish item" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ clothingSize: "10y" }),
    );
  });
});
