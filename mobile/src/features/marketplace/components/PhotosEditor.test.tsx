import { fireEvent, render, screen } from "@testing-library/react-native";

import { pickFromLibrary, takePhoto } from "../photoPicker";
import { type ItemPhoto, type NewPhoto } from "../types";
import { PhotosEditor } from "./PhotosEditor";

jest.mock("../photoPicker", () => ({
  pickFromLibrary: jest.fn(),
  takePhoto: jest.fn(),
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

const NEW_PHOTO: NewPhoto = {
  kind: "new",
  uri: "file:///new.jpg",
  mimeType: "image/jpeg",
};

function savedPhotos(count: number): ItemPhoto[] {
  return Array.from({ length: count }, (_, index) => ({
    kind: "saved" as const,
    path: `seller-1/photo-${index + 1}.jpg`,
  }));
}

async function renderEditor(photos: ItemPhoto[], error?: string) {
  const onChange = jest.fn();
  await render(
    <PhotosEditor photos={photos} onChange={onChange} error={error} />,
  );
  return onChange;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("PhotosEditor", () => {
  it("adds the chosen photos at the end", async () => {
    jest
      .mocked(pickFromLibrary)
      .mockResolvedValue({ photos: [NEW_PHOTO], message: null });
    const photos = savedPhotos(2);
    const onChange = await renderEditor(photos);

    await fireEvent.press(
      screen.getByRole("button", { name: "Choose photos" }),
    );

    expect(pickFromLibrary).toHaveBeenCalledWith(3);
    expect(onChange).toHaveBeenCalledWith([...photos, NEW_PHOTO]);
  });

  it("does not change anything when nothing is chosen", async () => {
    jest
      .mocked(pickFromLibrary)
      .mockResolvedValue({ photos: [], message: null });
    const onChange = await renderEditor([]);

    await fireEvent.press(
      screen.getByRole("button", { name: "Choose photos" }),
    );

    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows why some photos were not added", async () => {
    jest
      .mocked(pickFromLibrary)
      .mockResolvedValue({ photos: [], message: "Photo too big" });
    await renderEditor([]);

    await fireEvent.press(
      screen.getByRole("button", { name: "Choose photos" }),
    );

    expect(await screen.findByText("Photo too big")).toBeOnTheScreen();
  });

  it("adds a photo taken with the camera", async () => {
    jest
      .mocked(takePhoto)
      .mockResolvedValue({ photos: [NEW_PHOTO], message: null });
    const onChange = await renderEditor([]);

    await fireEvent.press(screen.getByRole("button", { name: "Take photo" }));

    expect(onChange).toHaveBeenCalledWith([NEW_PHOTO]);
  });

  it("removes a photo", async () => {
    const photos = savedPhotos(3);
    const onChange = await renderEditor(photos);

    await fireEvent.press(
      screen.getByRole("button", { name: "Remove photo 2" }),
    );

    expect(onChange).toHaveBeenCalledWith([photos[0], photos[2]]);
  });

  it("disables both buttons with the maximum number of photos", async () => {
    await renderEditor(savedPhotos(5));

    expect(
      screen.getByRole("button", { name: "Choose photos" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Take photo" })).toBeDisabled();
  });

  it("shows the validation error", async () => {
    await renderEditor([], "Add at least one photo");

    expect(screen.getByText("Add at least one photo")).toBeOnTheScreen();
  });
});
