import { fireEvent, render, screen } from "@testing-library/react-native";

import { ReviewPhotosViewer } from "./ReviewPhotosViewer";

jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) =>
    `https://cdn.test/${bucket}/${path}`,
}));

const PHOTOS = ["review-1/a.jpg", "review-1/b.jpg"];

describe("ReviewPhotosViewer", () => {
  it("shows the photos, starting at the chosen one", async () => {
    await render(
      <ReviewPhotosViewer
        photoPaths={PHOTOS}
        initialIndex={1}
        visible
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByLabelText("Photo 1")).toBeOnTheScreen();
    expect(screen.getByLabelText("Photo 2")).toBeOnTheScreen();
    expect(screen.getByText("2 / 2")).toBeOnTheScreen();
  });

  it("closes with its button", async () => {
    const onClose = jest.fn();
    await render(
      <ReviewPhotosViewer
        photoPaths={PHOTOS}
        initialIndex={0}
        visible
        onClose={onClose}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Close photos" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows nothing while it is not visible", async () => {
    await render(
      <ReviewPhotosViewer
        photoPaths={PHOTOS}
        initialIndex={0}
        visible={false}
        onClose={jest.fn()}
      />,
    );

    expect(screen.queryByLabelText("Photo 1")).not.toBeOnTheScreen();
  });
});
