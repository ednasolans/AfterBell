import { supabase } from "@/lib/supabase";

import {
  generateListingFromPhoto,
  readAsBase64,
  toListingResult,
} from "./generateListingFromPhoto";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

const PHOTO = { kind: "new", uri: "file:///photo.jpg", mimeType: "image/jpeg" } as const;
const LISTING = {
  title: "Botes de futbol",
  description: "Botes negres amb tacs.",
  type: "footwear",
  category: "football",
};

function mockFile(text: string) {
  const bytes = new TextEncoder().encode(text);
  jest.spyOn(globalThis, "fetch").mockResolvedValue({
    arrayBuffer: () => Promise.resolve(bytes.buffer),
  } as Response);
}

function mockInvoke(data: unknown, error: { message: string } | null = null) {
  jest.mocked(supabase.functions.invoke).mockResolvedValue({ data, error } as never);
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("readAsBase64", () => {
  it("encodes the bytes of the file", async () => {
    mockFile("hi");

    await expect(readAsBase64(PHOTO.uri)).resolves.toBe("aGk=");
    expect(globalThis.fetch).toHaveBeenCalledWith(PHOTO.uri);
  });

  it("returns the base64 of a data URI without reading a file", async () => {
    mockFile("unused");

    await expect(readAsBase64("data:image/png;base64,aGk=")).resolves.toBe("aGk=");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe("toListingResult", () => {
  it("returns the listing when it is READY", () => {
    expect(toListingResult({ status: "READY", listing: LISTING })).toEqual({
      status: "READY",
      listing: LISTING,
    });
  });

  it("empties an unknown type or category", () => {
    const result = toListingResult({
      status: "READY",
      listing: { ...LISTING, type: "toy", category: 7 },
    });
    expect(result).toEqual({
      status: "READY",
      listing: { ...LISTING, type: null, category: null },
    });
  });

  it.each(["NOT_RECOGNISED", "RATE_LIMITED", "UNAVAILABLE"])(
    "keeps the status %s",
    (status) => {
      expect(toListingResult({ status })).toEqual({ status });
    },
  );

  it.each([
    ["no body", null],
    ["an unknown status", { status: "WHAT" }],
    ["READY without a listing", { status: "READY" }],
    ["a listing without a title", { status: "READY", listing: { ...LISTING, title: 1 } }],
  ])("is UNAVAILABLE with %s", (_case, data) => {
    expect(toListingResult(data)).toEqual({ status: "UNAVAILABLE" });
  });
});

describe("generateListingFromPhoto", () => {
  it("sends the photo in base64 with its type and the language", async () => {
    mockFile("hi");
    mockInvoke({ status: "READY", listing: LISTING });

    await expect(generateListingFromPhoto(PHOTO, "ca")).resolves.toEqual({
      status: "READY",
      listing: LISTING,
    });
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      "generate-listing-from-photo",
      { body: { image: "aGk=", mimeType: "image/jpeg", locale: "ca" } },
    );
  });

  it("is UNAVAILABLE when the function fails", async () => {
    mockFile("hi");
    mockInvoke(null, { message: "Edge Function returned a non-2xx status code" });

    await expect(generateListingFromPhoto(PHOTO, "es")).resolves.toEqual({
      status: "UNAVAILABLE",
    });
  });
});