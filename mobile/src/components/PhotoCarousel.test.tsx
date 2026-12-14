import { fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import { PhotoCarousel } from "./PhotoCarousel";

jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) =>
    `https://cdn.test/${bucket}/${path}`,
}));

const PHOTOS = ["folder-1/a.jpg", "folder-1/b.jpg", "folder-1/c.jpg"];

describe("PhotoCarousel", () => {
  it("counts the photos from the first one", async () => {
    await render(<PhotoCarousel photos={PHOTOS} bucket="test-bucket" />);

    expect(screen.getByText("1 / 3")).toBeOnTheScreen();
  });

  it("starts at the given photo", async () => {
    await render(
      <PhotoCarousel photos={PHOTOS} bucket="test-bucket" initialIndex={1} />,
    );

    expect(screen.getByText("2 / 3")).toBeOnTheScreen();
  });

  it("shows the photos of the given bucket", async () => {
    await render(<PhotoCarousel photos={PHOTOS} bucket="test-bucket" />);

    expect(screen.getByLabelText("Photo 1").props.source).toEqual([
      { uri: "https://cdn.test/test-bucket/folder-1/a.jpg" },
    ]);
  });

  it("follows the page after a swipe", async () => {
    await render(<PhotoCarousel photos={PHOTOS} bucket="test-bucket" />);
    const width = Dimensions.get("window").width;

    await fireEvent(screen.getByLabelText("Photos"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: width * 2, y: 0 } },
    });

    expect(screen.getByText("3 / 3")).toBeOnTheScreen();
  });

  it("has no counter with a single photo", async () => {
    await render(
      <PhotoCarousel photos={["folder-1/a.jpg"]} bucket="test-bucket" />,
    );

    expect(screen.queryByText("1 / 1")).not.toBeOnTheScreen();
  });
});
