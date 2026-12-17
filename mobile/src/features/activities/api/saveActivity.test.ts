import { currentUserId } from "@/lib/currentUserId";
import { removePhotos, uploadNewPhotos } from "@/lib/photoStorage";
import { supabase } from "@/lib/supabase";

import { type ActivityForm } from "../types";
import { deleteActivity } from "./deleteActivity";
import { saveActivity } from "./saveActivity";
import { toActivityInsert } from "./toActivityInsert";

// #258: the photo of an activity is uploaded before saving it

jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: jest.fn(), from: jest.fn() },
}));
jest.mock("@/lib/currentUserId", () => ({
  currentUserId: jest.fn().mockResolvedValue("provider-1"),
}));
jest.mock("@/lib/photoStorage", () => ({
  uploadNewPhotos: jest.fn(),
  removePhotos: jest.fn().mockResolvedValue(undefined),
  photoUrl: (bucket: string, path: string) => `https://cdn/${bucket}/${path}`,
}));

const FORM: ActivityForm = {
  isTutor: false,
  languages: [],
  title: "Painting",
  description: "",
  category: "art",
  type: "whole_year",
  eventType: null,
  startDate: null,
  endDate: null,
  targetAgeRanges: ["7-9"],
  schedule: [{ day: "monday", startTime: "17:00", endTime: "18:00" }],
  price: 20,
  pricePeriod: "per_month",
  maxParticipants: 10,
  unlimitedParticipants: false,
  addressId: "address-1",
  photos: [],
};

const NEW_PHOTO = {
  kind: "new",
  uri: "file:///photo.jpg",
  mimeType: "image/jpeg",
} as const;
const SAVED_PHOTO = { kind: "saved", path: "provider-1/old.jpg" } as const;

const rpc = jest.mocked(supabase.rpc);
const upload = jest.mocked(uploadNewPhotos);
const remove = jest.mocked(removePhotos);

function rpcResult(error: { message: string } | null) {
  return { error } as Awaited<ReturnType<typeof supabase.rpc>>;
}

beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockResolvedValue(rpcResult(null));
});

describe("saveActivity with a photo", () => {
  it("uploads a new photo to the folder of the provider and saves its path", async () => {
    upload.mockResolvedValue({
      paths: ["provider-1/new.jpg"],
      uploaded: ["provider-1/new.jpg"],
    });
    const form = { ...FORM, photos: [NEW_PHOTO] };

    await saveActivity(null, form);

    expect(upload).toHaveBeenCalledWith("activity-photos", "provider-1", [
      NEW_PHOTO,
    ]);
    expect(rpc).toHaveBeenCalledWith("save_activity_with_languages", {
      p_activity: {
        ...toActivityInsert(form),
        photo_path: "provider-1/new.jpg",
      },
      p_languages: [],
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it("saves no photo and asks for no user when there is none", async () => {
    upload.mockResolvedValue({ paths: [], uploaded: [] });

    await saveActivity(null, FORM);

    expect(currentUserId).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith(
      "save_activity_with_languages",
      expect.objectContaining({
        p_activity: expect.objectContaining({ photo_path: null }),
      }),
    );
  });

  it("deletes the photo just uploaded when the activity cannot be saved", async () => {
    upload.mockResolvedValue({
      paths: ["provider-1/new.jpg"],
      uploaded: ["provider-1/new.jpg"],
    });
    rpc.mockResolvedValue(rpcResult({ message: "boom" }));

    await expect(
      saveActivity("activity-1", { ...FORM, photos: [NEW_PHOTO] }),
    ).rejects.toThrow("boom");

    expect(remove).toHaveBeenCalledWith("activity-photos", [
      "provider-1/new.jpg",
    ]);
  });

  it("does not save the activity when the photo cannot be uploaded", async () => {
    upload.mockRejectedValue(new Error("The photos could not be uploaded"));

    await expect(
      saveActivity(null, { ...FORM, photos: [NEW_PHOTO] }),
    ).rejects.toThrow("The photos could not be uploaded");

    expect(rpc).not.toHaveBeenCalled();
  });

  it("deletes the old photo once it is replaced", async () => {
    upload.mockResolvedValue({
      paths: ["provider-1/new.jpg"],
      uploaded: ["provider-1/new.jpg"],
    });

    await saveActivity(
      "activity-1",
      { ...FORM, photos: [NEW_PHOTO] },
      "provider-1/old.jpg",
    );

    expect(remove).toHaveBeenCalledWith("activity-photos", [
      "provider-1/old.jpg",
    ]);
  });

  it("deletes the old photo once it is removed", async () => {
    upload.mockResolvedValue({ paths: [], uploaded: [] });

    await saveActivity("activity-1", FORM, "provider-1/old.jpg");

    expect(rpc).toHaveBeenCalledWith(
      "save_activity_with_languages",
      expect.objectContaining({
        p_activity: expect.objectContaining({ photo_path: null }),
      }),
    );
    expect(remove).toHaveBeenCalledWith("activity-photos", [
      "provider-1/old.jpg",
    ]);
  });

  it("keeps the saved photo when it does not change", async () => {
    upload.mockResolvedValue({ paths: ["provider-1/old.jpg"], uploaded: [] });

    await saveActivity(
      "activity-1",
      { ...FORM, photos: [SAVED_PHOTO] },
      "provider-1/old.jpg",
    );

    expect(currentUserId).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("deleteActivity with a photo", () => {
  function mockDelete(data: { id: string; photo_path: string | null }[]) {
    const query = {
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      select: jest.fn().mockResolvedValue({ data, error: null }),
    };
    jest
      .mocked(supabase.from)
      .mockReturnValue(query as unknown as ReturnType<typeof supabase.from>);
    return query;
  }

  it("deletes the photo of the activity after the activity", async () => {
    const query = mockDelete([
      { id: "activity-1", photo_path: "provider-1/old.jpg" },
    ]);

    await deleteActivity("activity-1");

    expect(query.select).toHaveBeenCalledWith("id, photo_path");
    expect(remove).toHaveBeenCalledWith("activity-photos", [
      "provider-1/old.jpg",
    ]);
  });

  it("deletes nothing else when the activity had no photo", async () => {
    mockDelete([{ id: "activity-1", photo_path: null }]);

    await deleteActivity("activity-1");

    expect(remove).toHaveBeenCalledWith("activity-photos", []);
  });
});
