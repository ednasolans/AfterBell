import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import { pickFromLibrary, takePhoto } from "@/lib/photoPicker";
import { type ItemPhoto, type NewPhoto, type PhotoEdit } from "@/lib/photos";

import { PhotosEditor } from "./PhotosEditor";

jest.mock("@/lib/photoPicker", () => ({
  pickFromLibrary: jest.fn(),
  takePhoto: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) =>
    `https://cdn.test/${bucket}/${path}`,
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

async function renderEditor(photos: ItemPhoto[], error?: string, max = 5) {
  const onChange = jest.fn();
  await render(
    <PhotosEditor
      photos={photos}
      onChange={onChange}
      title="Photos"
      help={`Up to ${max} photos`}
      max={max}
      bucket="test-bucket"
      error={error}
    />,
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

  it("shows the title and the help", async () => {
    await renderEditor([]);

    expect(screen.getByRole("header", { name: "Photos" })).toBeOnTheScreen();
    expect(screen.getByText("Up to 5 photos")).toBeOnTheScreen();
  });

  it("disables both buttons with the given maximum", async () => {
    await renderEditor(savedPhotos(3), undefined, 3);

    expect(
      screen.getByRole("button", { name: "Choose photos" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Take photo" })).toBeDisabled();
  });

  it("shows the saved photos", async () => {
    await renderEditor(savedPhotos(1));

    expect(screen.getByLabelText("Photo 1")).toBeOnTheScreen();
  });

  it("shows the validation error", async () => {
    await renderEditor([], "Add at least one photo");

    expect(screen.getByText("Add at least one photo")).toBeOnTheScreen();
  });

  describe("background removal", () => {
    const CLEAN_PHOTO: NewPhoto = {
      kind: "new",
      uri: "data:image/png;base64,aGk=",
      mimeType: "image/png",
    };

    // The editor with its photos in state, as in a real form
    function Harness({
      initial,
      removeBackground,
    }: Readonly<{
      initial: ItemPhoto[];
      removeBackground: (photo: NewPhoto) => Promise<PhotoEdit>;
    }>) {
      const [photos, setPhotos] = useState(initial);
      return (
        <PhotosEditor
          photos={photos}
          onChange={setPhotos}
          title="Photos"
          help="Help"
          max={5}
          bucket="test-bucket"
          removeBackground={removeBackground}
        />
      );
    }

    it("is not offered without the option", async () => {
      await renderEditor([NEW_PHOTO]);

      expect(
        screen.queryByRole("button", {
          name: "Remove the background of photo 1",
        }),
      ).toBeNull();
    });

    it("is offered only for new photos, with a hint", async () => {
      await render(
        <Harness
          initial={[...savedPhotos(1), NEW_PHOTO]}
          removeBackground={jest.fn()}
        />,
      );

      expect(
        screen.queryByRole("button", {
          name: "Remove the background of photo 1",
        }),
      ).toBeNull();
      expect(
        screen.getByRole("button", {
          name: "Remove the background of photo 2",
        }),
      ).toBeOnTheScreen();
      expect(
        screen.getByText(/Tap the wand on a photo to remove its background/),
      ).toBeOnTheScreen();
    });

    it("replaces the photo and can restore the original", async () => {
      const removeBackground = jest
        .fn()
        .mockResolvedValue({ photo: CLEAN_PHOTO });
      await render(
        <Harness initial={[NEW_PHOTO]} removeBackground={removeBackground} />,
      );

      await fireEvent.press(
        screen.getByRole("button", {
          name: "Remove the background of photo 1",
        }),
      );

      expect(removeBackground).toHaveBeenCalledWith(NEW_PHOTO);
      const restore = await screen.findByRole("button", {
        name: "Restore the original photo 1",
      });

      await fireEvent.press(restore);

      expect(
        await screen.findByRole("button", {
          name: "Remove the background of photo 1",
        }),
      ).toBeOnTheScreen();
      expect(removeBackground).toHaveBeenCalledTimes(1);
    });

    it("keeps the photo and shows why when it fails", async () => {
      const removeBackground = jest
        .fn()
        .mockResolvedValue({ message: "Not available now" });
      await render(
        <Harness initial={[NEW_PHOTO]} removeBackground={removeBackground} />,
      );

      await fireEvent.press(
        screen.getByRole("button", {
          name: "Remove the background of photo 1",
        }),
      );

      expect(await screen.findByText("Not available now")).toBeOnTheScreen();
      expect(
        screen.getByRole("button", {
          name: "Remove the background of photo 1",
        }),
      ).toBeOnTheScreen();
    });

    it("shows that it is working while it waits", async () => {
      let finish: (edit: PhotoEdit) => void = () => undefined;
      const removeBackground = () =>
        new Promise<PhotoEdit>((resolve) => {
          finish = resolve;
        });
      await render(
        <Harness initial={[NEW_PHOTO]} removeBackground={removeBackground} />,
      );

      const pressing = fireEvent.press(
        screen.getByRole("button", {
          name: "Remove the background of photo 1",
        }),
      );

      expect(
        await screen.findByLabelText("Removing the background of photo 1"),
      ).toBeOnTheScreen();
      finish({ photo: CLEAN_PHOTO });
      await pressing;
    });
  });
});
