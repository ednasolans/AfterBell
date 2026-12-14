import { base64FromDataUri, readPhotoBytes, toDataUri } from "./photoData";

function text(buffer: ArrayBuffer): string {
  return new TextDecoder().decode(new Uint8Array(buffer));
}

describe("photoData", () => {
  it("builds a data URI and reads its base64 back", () => {
    const uri = toDataUri("image/png", "aGk=");

    expect(uri).toBe("data:image/png;base64,aGk=");
    expect(base64FromDataUri(uri)).toBe("aGk=");
  });

  it("returns null for a file URI", () => {
    expect(base64FromDataUri("file:///photo.jpg")).toBeNull();
  });

  it("decodes the bytes of a data URI without fetch", async () => {
    globalThis.fetch = jest.fn();

    const bytes = await readPhotoBytes("data:image/png;base64,aGk=");

    expect(text(bytes)).toBe("hi");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("fetches the bytes of a file", async () => {
    const buffer = new TextEncoder().encode("hi").buffer;
    globalThis.fetch = jest
      .fn()
      .mockResolvedValue({ arrayBuffer: () => Promise.resolve(buffer) });

    await expect(readPhotoBytes("file:///photo.jpg")).resolves.toBe(buffer);
    expect(globalThis.fetch).toHaveBeenCalledWith("file:///photo.jpg");
  });
});
