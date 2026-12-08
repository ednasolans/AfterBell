import { randomUUID } from "expo-crypto";

import { supabase } from "@/lib/supabase";

import { PHOTO_UPLOAD_ERROR, type ItemPhoto } from "@/lib/photos";
import { photoUrl, removePhotos, uploadNewPhotos } from "./photoStorage";

jest.mock("@/lib/supabase", () => ({
  supabase: { storage: { from: jest.fn() } },
}));
jest.mock("expo-crypto", () => ({ randomUUID: jest.fn() }));

const bucket = {
  upload: jest.fn(),
  remove: jest.fn(),
  getPublicUrl: jest.fn(),
};

const BUCKET = "test-bucket";
const SAVED: ItemPhoto = { kind: "saved", path: "seller-1/old.jpg" };
const JPEG: ItemPhoto = {
  kind: "new",
  uri: "file:///a.jpg",
  mimeType: "image/jpeg",
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(supabase.storage.from).mockReturnValue(bucket as never);
  bucket.upload.mockResolvedValue({ error: null });
  bucket.remove.mockResolvedValue({ error: null });
  jest
    .mocked(randomUUID)
    .mockReturnValueOnce("uuid-1")
    .mockReturnValueOnce("uuid-2");
  globalThis.fetch = jest.fn().mockResolvedValue({
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
  }) as never;
});

describe("photoUrl", () => {
  it("returns the public URL of the photo", () => {
    bucket.getPublicUrl.mockReturnValue({
      data: { publicUrl: "https://cdn.test/seller-1/old.jpg" },
    });

    expect(photoUrl(BUCKET, "seller-1/old.jpg")).toBe(
      "https://cdn.test/seller-1/old.jpg",
    );
    expect(supabase.storage.from).toHaveBeenCalledWith(BUCKET);
    expect(bucket.getPublicUrl).toHaveBeenCalledWith("seller-1/old.jpg");
  });
});

describe("uploadNewPhotos", () => {
  it("keeps the order and uploads only the new photos, without upsert", async () => {
    const result = await uploadNewPhotos(BUCKET, "seller-1", [SAVED, JPEG]);

    expect(result).toEqual({
      paths: ["seller-1/old.jpg", "seller-1/uuid-1.jpg"],
      uploaded: ["seller-1/uuid-1.jpg"],
    });
    expect(supabase.storage.from).toHaveBeenCalledWith(BUCKET);
    expect(bucket.upload).toHaveBeenCalledTimes(1);
    expect(bucket.upload).toHaveBeenCalledWith(
      "seller-1/uuid-1.jpg",
      expect.any(ArrayBuffer),
      { contentType: "image/jpeg" },
    );
  });

  it("uses the extension of each format", async () => {
    const { paths } = await uploadNewPhotos(BUCKET, "seller-1", [
      { kind: "new", uri: "file:///a.png", mimeType: "image/png" },
      { kind: "new", uri: "file:///b.webp", mimeType: "image/webp" },
    ]);

    expect(paths).toEqual(["seller-1/uuid-1.png", "seller-1/uuid-2.webp"]);
  });

  it("deletes the uploaded photos when a later upload fails", async () => {
    bucket.upload
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "storage error" } });

    await expect(
      uploadNewPhotos(BUCKET, "seller-1", [JPEG, JPEG]),
    ).rejects.toThrow(PHOTO_UPLOAD_ERROR);

    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/uuid-1.jpg"]);
  });

  it("deletes the uploaded photos when reading a file fails", async () => {
    jest
      .mocked(globalThis.fetch)
      .mockResolvedValueOnce({
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
      } as Response)
      .mockRejectedValueOnce(new Error("file not found"));

    await expect(
      uploadNewPhotos(BUCKET, "seller-1", [JPEG, JPEG]),
    ).rejects.toThrow("file not found");

    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/uuid-1.jpg"]);
  });
});

describe("removePhotos", () => {
  it("does nothing when there are no paths", async () => {
    await removePhotos(BUCKET, []);

    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("removes the given paths", async () => {
    await removePhotos(BUCKET, ["seller-1/old.jpg"]);

    expect(supabase.storage.from).toHaveBeenCalledWith(BUCKET);
    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/old.jpg"]);
  });
});
