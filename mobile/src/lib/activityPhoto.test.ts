import { ACTIVITY_PHOTOS_BUCKET, activityPhoto } from "./activityPhoto";
import { ACTIVITY_IMAGES } from "./activityVisuals";

jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) => `https://cdn/${bucket}/${path}`,
}));

describe("activityPhoto", () => {
  it("uses the photo chosen by the provider", () => {
    expect(
      activityPhoto({ category: "art", photoPath: "provider-1/photo.jpg" }),
    ).toBe(`https://cdn/${ACTIVITY_PHOTOS_BUCKET}/provider-1/photo.jpg`);
  });

  it("uses the image of the category when there is no photo", () => {
    expect(activityPhoto({ category: "art", photoPath: null })).toBe(
      ACTIVITY_IMAGES.art,
    );
  });

  it("uses the default image for a category added later", () => {
    expect(activityPhoto({ category: "board_games", photoPath: null })).toBe(
      ACTIVITY_IMAGES.other,
    );
  });
});
