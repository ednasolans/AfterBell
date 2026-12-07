import { fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import { PhotoCarousel } from "./PhotoCarousel";

jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

const PHOTOS = ["seller-1/a.jpg", "seller-1/b.jpg", "seller-1/c.jpg"];

describe("PhotoCarousel", () => {
  it("counts the photos from the first one", async () => {
    await render(<PhotoCarousel photos={PHOTOS} />);

    expect(screen.getByText("1 / 3")).toBeOnTheScreen();
  });

  it("follows the page after a swipe", async () => {
    await render(<PhotoCarousel photos={PHOTOS} />);
    const width = Dimensions.get("window").width;

    await fireEvent(screen.getByLabelText("Photos"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: width * 2, y: 0 } },
    });

    expect(screen.getByText("3 / 3")).toBeOnTheScreen();
  });

  it("has no counter with a single photo", async () => {
    await render(<PhotoCarousel photos={["seller-1/a.jpg"]} />);

    expect(screen.queryByText("1 / 1")).not.toBeOnTheScreen();
  });
});
