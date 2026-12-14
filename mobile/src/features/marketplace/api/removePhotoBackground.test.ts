import { supabase } from "@/lib/supabase";

import {
  photoWithoutBackground,
  removePhotoBackground,
  toBackgroundResult,
} from "./removePhotoBackground";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

const PHOTO = {
  kind: "new",
  uri: "data:image/jpeg;base64,aGk=",
  mimeType: "image/jpeg",
} as const;
const CLEAN_PHOTO = {
  kind: "new",
  uri: "data:image/png;base64,cG5n",
  mimeType: "image/png",
};

function mockInvoke(data: unknown, error: { message: string } | null = null) {
  jest
    .mocked(supabase.functions.invoke)
    .mockResolvedValue({ data, error } as never);
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("toBackgroundResult", () => {
  it("returns the PNG as a new photo when it is READY", () => {
    expect(toBackgroundResult({ status: "READY", image: "cG5n" })).toEqual({
      status: "READY",
      photo: CLEAN_PHOTO,
    });
  });

  it("keeps RATE_LIMITED", () => {
    expect(toBackgroundResult({ status: "RATE_LIMITED" })).toEqual({
      status: "RATE_LIMITED",
    });
  });

  it.each([
    null,
    {},
    { status: "READY" },
    { status: "READY", image: "not base64!" },
    { status: "SOMETHING" },
  ])("treats %p as UNAVAILABLE", (data) => {
    expect(toBackgroundResult(data)).toEqual({ status: "UNAVAILABLE" });
  });
});

describe("removePhotoBackground", () => {
  it("sends the photo in base64 to the Edge Function", async () => {
    mockInvoke({ status: "READY", image: "cG5n" });

    await expect(removePhotoBackground(PHOTO)).resolves.toEqual({
      status: "READY",
      photo: CLEAN_PHOTO,
    });
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      "remove-photo-background",
      { body: { image: "aGk=", mimeType: "image/jpeg" } },
    );
  });

  it("is UNAVAILABLE when the call fails", async () => {
    mockInvoke(null, { message: "down" });

    await expect(removePhotoBackground(PHOTO)).resolves.toEqual({
      status: "UNAVAILABLE",
    });
  });

  it("is UNAVAILABLE when the photo cannot be read", async () => {
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no file"));

    await expect(
      removePhotoBackground({ ...PHOTO, uri: "file:///missing.jpg" }),
    ).resolves.toEqual({ status: "UNAVAILABLE" });
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });
});

describe("photoWithoutBackground", () => {
  it("returns the new photo", async () => {
    mockInvoke({ status: "READY", image: "cG5n" });

    await expect(photoWithoutBackground(PHOTO)).resolves.toEqual({
      photo: CLEAN_PHOTO,
    });
  });

  it.each([
    [
      "RATE_LIMITED",
      "You have removed the background of many photos. Try again later.",
    ],
    [
      "UNAVAILABLE",
      "The background cannot be removed now. You can publish the photo as it is.",
    ],
  ])("explains %s", async (status, message) => {
    mockInvoke({ status });

    await expect(photoWithoutBackground(PHOTO)).resolves.toEqual({ message });
  });
});
