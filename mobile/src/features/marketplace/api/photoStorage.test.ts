import * as photoStorage from "@/lib/photoStorage";
import { type ItemPhoto } from "@/lib/photos";

import { photoUrl, removePhotos, uploadNewPhotos } from "./photoStorage";

jest.mock("@/lib/photoStorage", () => ({
  photoUrl: jest.fn(),
  removePhotos: jest.fn(),
  uploadNewPhotos: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
});

describe("marketplace photoStorage", () => {
  it("builds the URL in the marketplace bucket", () => {
    jest.mocked(photoStorage.photoUrl).mockReturnValue("https://cdn.test/a");

    expect(photoUrl("seller-1/a.jpg")).toBe("https://cdn.test/a");
    expect(photoStorage.photoUrl).toHaveBeenCalledWith(
      "marketplace-photos",
      "seller-1/a.jpg",
    );
  });

  it("removes the photos from the marketplace bucket", async () => {
    await removePhotos(["seller-1/a.jpg"]);

    expect(photoStorage.removePhotos).toHaveBeenCalledWith(
      "marketplace-photos",
      ["seller-1/a.jpg"],
    );
  });

  it("uploads the photos to the folder of the seller", async () => {
    const photos: ItemPhoto[] = [{ kind: "saved", path: "seller-1/a.jpg" }];
    const uploaded = { paths: ["seller-1/a.jpg"], uploaded: [] };
    jest.mocked(photoStorage.uploadNewPhotos).mockResolvedValue(uploaded);

    await expect(uploadNewPhotos("seller-1", photos)).resolves.toBe(uploaded);
    expect(photoStorage.uploadNewPhotos).toHaveBeenCalledWith(
      "marketplace-photos",
      "seller-1",
      photos,
    );
  });
});
