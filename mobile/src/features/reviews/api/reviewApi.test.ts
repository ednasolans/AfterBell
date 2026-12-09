import { removePhotos, uploadNewPhotos } from "@/lib/photoStorage";
import { PHOTO_UPLOAD_ERROR, type NewPhoto } from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import { MY_REVIEW_ROW, NO_REVIEW_ROW } from "@/test-utils/reviewFixtures";
import {
  createQueryBuilderMock,
  type QueryBuilderMock,
} from "@/test-utils/supabaseQueryMock";

import { REVIEW_NOT_EDITABLE_ERROR } from "../reviewErrors";
import { type ActivityReviewForm } from "../types";
import { createActivityReview } from "./createActivityReview";
import { deleteActivityReview } from "./deleteActivityReview";
import { fetchActivityReviews } from "./fetchActivityReviews";
import { fetchMyActivityReview } from "./fetchMyActivityReview";
import { updateActivityReview } from "./updateActivityReview";

jest.mock("@/lib/supabase", () => ({
  supabase: { from: jest.fn(), rpc: jest.fn() },
}));
jest.mock("@/lib/photoStorage", () => ({
  uploadNewPhotos: jest.fn(),
  removePhotos: jest.fn(),
}));

type QueryResult = Parameters<typeof createQueryBuilderMock>[0];

const DATABASE_ERROR = { message: "database error" };
const BUCKET = "review-photos";
const NEW_PHOTO: NewPhoto = {
  kind: "new",
  uri: "file:///a.jpg",
  mimeType: "image/jpeg",
};
const FORM: ActivityReviewForm = { rating: 4, body: "Great", photos: [] };

// The queries in the order they are made, each with its table
let queries: { table: string; builder: QueryBuilderMock }[];

// One result per call to supabase.from, in order
function mockQueries(tables: [string, QueryResult][]) {
  queries = [];
  const pending = [...tables];
  jest.mocked(supabase.from).mockImplementation(((table: string) => {
    const next = pending.shift();
    if (!next || next[0] !== table) {
      throw new Error(`Unexpected query to ${table}`);
    }
    const builder = createQueryBuilderMock(next[1]);
    queries.push({ table, builder });
    return builder;
  }) as never);
}

function mockRpc(result: unknown) {
  jest
    .mocked(supabase.rpc)
    .mockResolvedValue(result as Awaited<ReturnType<typeof supabase.rpc>>);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(removePhotos).mockResolvedValue(undefined);
});

describe("fetchMyActivityReview", () => {
  it("reads the review of the family for the activity", async () => {
    mockRpc({ data: [MY_REVIEW_ROW], error: null });

    const result = await fetchMyActivityReview("activity-1");

    expect(supabase.rpc).toHaveBeenCalledWith("my_activity_review", {
      p_activity_id: "activity-1",
    });
    expect(result.review?.id).toBe("review-1");
  });

  it("knows that the family can write a review", async () => {
    mockRpc({ data: [NO_REVIEW_ROW], error: null });

    await expect(fetchMyActivityReview("activity-1")).resolves.toEqual({
      review: null,
      canReview: true,
    });
  });

  it("throws the error of the database", async () => {
    mockRpc({ data: null, error: DATABASE_ERROR });

    await expect(fetchMyActivityReview("activity-1")).rejects.toThrow(
      "database error",
    );
  });

  it("throws when the function returns no row", async () => {
    mockRpc({ data: [], error: null });

    await expect(fetchMyActivityReview("activity-1")).rejects.toThrow(
      "could not be loaded",
    );
  });
});

describe("createActivityReview", () => {
  it("saves the review without photos and uploads nothing", async () => {
    mockQueries([
      ["activity_reviews", { data: { id: "review-9" }, error: null }],
    ]);

    await expect(
      createActivityReview({ activityId: "activity-1", form: FORM }),
    ).resolves.toBe("review-9");

    expect(queries[0].builder.insert).toHaveBeenCalledWith({
      activity_id: "activity-1",
      rating: 4,
      body: "Great",
    });
    expect(uploadNewPhotos).not.toHaveBeenCalled();
  });

  it("uploads the photos to the folder of the review and saves their rows", async () => {
    mockQueries([
      ["activity_reviews", { data: { id: "review-9" }, error: null }],
      ["activity_review_photos", { data: null, error: null }],
    ]);
    jest.mocked(uploadNewPhotos).mockResolvedValue({
      paths: ["review-9/1.jpg", "review-9/2.jpg"],
      uploaded: ["review-9/1.jpg", "review-9/2.jpg"],
    });
    const photos = [NEW_PHOTO, NEW_PHOTO];

    await createActivityReview({
      activityId: "activity-1",
      form: { ...FORM, photos },
    });

    expect(uploadNewPhotos).toHaveBeenCalledWith(BUCKET, "review-9", photos);
    expect(queries[1].builder.insert).toHaveBeenCalledWith([
      { review_id: "review-9", storage_path: "review-9/1.jpg", position: 1 },
      { review_id: "review-9", storage_path: "review-9/2.jpg", position: 2 },
    ]);
  });

  it("throws the error of the database without uploading", async () => {
    mockQueries([["activity_reviews", { data: null, error: DATABASE_ERROR }]]);

    await expect(
      createActivityReview({
        activityId: "activity-1",
        form: { ...FORM, photos: [NEW_PHOTO] },
      }),
    ).rejects.toThrow("database error");

    expect(uploadNewPhotos).not.toHaveBeenCalled();
  });

  it("throws when the form was not validated, without saving anything", async () => {
    mockQueries([]);

    await expect(
      createActivityReview({
        activityId: "activity-1",
        form: { ...FORM, rating: null },
      }),
    ).rejects.toThrow("not validated");

    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("deletes the review when a photo cannot be uploaded", async () => {
    mockQueries([
      ["activity_reviews", { data: { id: "review-9" }, error: null }],
      ["activity_reviews", { data: null, error: null }],
    ]);
    jest
      .mocked(uploadNewPhotos)
      .mockRejectedValue(new Error(PHOTO_UPLOAD_ERROR));

    await expect(
      createActivityReview({
        activityId: "activity-1",
        form: { ...FORM, photos: [NEW_PHOTO] },
      }),
    ).rejects.toThrow(PHOTO_UPLOAD_ERROR);

    expect(queries[1].builder.delete).toHaveBeenCalled();
    expect(queries[1].builder.eq).toHaveBeenCalledWith("id", "review-9");
  });

  it("deletes the files and the review when the photo rows fail", async () => {
    mockQueries([
      ["activity_reviews", { data: { id: "review-9" }, error: null }],
      ["activity_review_photos", { data: null, error: DATABASE_ERROR }],
      ["activity_reviews", { data: null, error: null }],
    ]);
    jest.mocked(uploadNewPhotos).mockResolvedValue({
      paths: ["review-9/1.jpg"],
      uploaded: ["review-9/1.jpg"],
    });

    await expect(
      createActivityReview({
        activityId: "activity-1",
        form: { ...FORM, photos: [NEW_PHOTO] },
      }),
    ).rejects.toThrow("database error");

    expect(removePhotos).toHaveBeenCalledWith(BUCKET, ["review-9/1.jpg"]);
    expect(queries[2].builder.delete).toHaveBeenCalled();
  });
});

describe("updateActivityReview", () => {
  const SAVED_A = { kind: "saved" as const, path: "review-1/a.jpg" };
  const INPUT = {
    reviewId: "review-1",
    form: { ...FORM, rating: 5, photos: [SAVED_A] },
    previousPhotos: ["review-1/a.jpg"],
  };

  it("changes the rating and the text", async () => {
    mockQueries([
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
    ]);

    await updateActivityReview(INPUT);

    expect(queries[0].builder.update).toHaveBeenCalledWith({
      rating: 5,
      body: "Great",
    });
    expect(queries[0].builder.eq).toHaveBeenCalledWith("id", "review-1");
  });

  it("throws when the review is not the account's", async () => {
    mockQueries([["activity_reviews", { data: [], error: null }]]);

    await expect(updateActivityReview(INPUT)).rejects.toThrow(
      REVIEW_NOT_EDITABLE_ERROR,
    );
  });

  it("throws the error of the database", async () => {
    mockQueries([["activity_reviews", { data: null, error: DATABASE_ERROR }]]);

    await expect(updateActivityReview(INPUT)).rejects.toThrow("database error");
  });

  it("removes the rows and then the files of the removed photos", async () => {
    mockQueries([
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
      ["activity_review_photos", { data: null, error: null }],
    ]);

    await updateActivityReview({
      ...INPUT,
      previousPhotos: ["review-1/a.jpg", "review-1/b.jpg"],
    });

    expect(queries[1].builder.in).toHaveBeenCalledWith("storage_path", [
      "review-1/b.jpg",
    ]);
    expect(removePhotos).toHaveBeenCalledWith(BUCKET, ["review-1/b.jpg"]);
  });

  it("throws when the rows of the removed photos cannot be deleted", async () => {
    mockQueries([
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
      ["activity_review_photos", { data: null, error: DATABASE_ERROR }],
    ]);

    await expect(
      updateActivityReview({
        ...INPUT,
        previousPhotos: ["review-1/a.jpg", "review-1/b.jpg"],
      }),
    ).rejects.toThrow("database error");

    expect(removePhotos).not.toHaveBeenCalled();
  });

  it("gives the new photos the free positions", async () => {
    mockQueries([
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
      [
        "activity_review_photos",
        { data: [{ position: 1 }, { position: 3 }], error: null },
      ],
      ["activity_review_photos", { data: null, error: null }],
    ]);
    jest.mocked(uploadNewPhotos).mockResolvedValue({
      paths: ["review-1/n.jpg"],
      uploaded: ["review-1/n.jpg"],
    });

    await updateActivityReview({
      ...INPUT,
      form: { ...INPUT.form, photos: [SAVED_A, NEW_PHOTO] },
    });

    expect(uploadNewPhotos).toHaveBeenCalledWith(BUCKET, "review-1", [
      NEW_PHOTO,
    ]);
    expect(queries[2].builder.insert).toHaveBeenCalledWith([
      { review_id: "review-1", storage_path: "review-1/n.jpg", position: 2 },
    ]);
  });

  it("throws when the used positions cannot be read", async () => {
    mockQueries([
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
      ["activity_review_photos", { data: null, error: DATABASE_ERROR }],
    ]);

    await expect(
      updateActivityReview({
        ...INPUT,
        form: { ...INPUT.form, photos: [SAVED_A, NEW_PHOTO] },
      }),
    ).rejects.toThrow("database error");

    expect(uploadNewPhotos).not.toHaveBeenCalled();
  });

  it("removes the uploaded files when the photo rows fail", async () => {
    mockQueries([
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
      ["activity_review_photos", { data: [], error: null }],
      ["activity_review_photos", { data: null, error: DATABASE_ERROR }],
    ]);
    jest.mocked(uploadNewPhotos).mockResolvedValue({
      paths: ["review-1/n.jpg"],
      uploaded: ["review-1/n.jpg"],
    });

    await expect(
      updateActivityReview({
        ...INPUT,
        form: { ...INPUT.form, photos: [SAVED_A, NEW_PHOTO] },
      }),
    ).rejects.toThrow("database error");

    expect(removePhotos).toHaveBeenCalledWith(BUCKET, ["review-1/n.jpg"]);
  });
});

describe("deleteActivityReview", () => {
  it("removes the files before deleting the review", async () => {
    mockQueries([
      [
        "activity_review_photos",
        { data: [{ storage_path: "review-1/a.jpg" }], error: null },
      ],
      ["activity_reviews", { data: [{ id: "review-1" }], error: null }],
    ]);

    await deleteActivityReview("review-1");

    expect(removePhotos).toHaveBeenCalledWith(BUCKET, ["review-1/a.jpg"]);
    const removeOrder = jest.mocked(removePhotos).mock.invocationCallOrder[0];
    const deleteOrder = queries[1].builder.delete.mock.invocationCallOrder[0];
    expect(removeOrder).toBeLessThan(deleteOrder);
  });

  it("throws when the paths cannot be read, without deleting", async () => {
    mockQueries([
      ["activity_review_photos", { data: null, error: DATABASE_ERROR }],
    ]);

    await expect(deleteActivityReview("review-1")).rejects.toThrow(
      "database error",
    );

    expect(removePhotos).not.toHaveBeenCalled();
  });

  it("throws the error of the database", async () => {
    mockQueries([
      ["activity_review_photos", { data: [], error: null }],
      ["activity_reviews", { data: null, error: DATABASE_ERROR }],
    ]);

    await expect(deleteActivityReview("review-1")).rejects.toThrow(
      "database error",
    );
  });

  it("throws when the review is not the account's", async () => {
    mockQueries([
      ["activity_review_photos", { data: [], error: null }],
      ["activity_reviews", { data: [], error: null }],
    ]);

    await expect(deleteActivityReview("review-1")).rejects.toThrow(
      REVIEW_NOT_EDITABLE_ERROR,
    );
  });
});

describe("fetchActivityReviews", () => {
  const LIST_ROW = {
    id: "review-1",
    rating: 4,
    body: "Great",
    photo_paths: ["review-1/a.jpg"],
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    is_mine: false,
    is_my_family: false,
  };

  it("asks for one page of the activity and maps the reviews", async () => {
    mockRpc({ data: [LIST_ROW], error: null });

    const result = await fetchActivityReviews({
      activityId: "activity-1",
      limit: 20,
      offset: 40,
    });

    expect(supabase.rpc).toHaveBeenCalledWith("list_activity_reviews", {
      p_activity_id: "activity-1",
      p_limit: 20,
      p_offset: 40,
    });
    expect(result).toEqual([
      {
        id: "review-1",
        rating: 4,
        body: "Great",
        photoPaths: ["review-1/a.jpg"],
        createdAt: "2026-12-01T10:00:00Z",
        updatedAt: "2026-12-01T10:00:00Z",
      },
    ]);
  });

  it("throws the error of the database", async () => {
    mockRpc({ data: null, error: DATABASE_ERROR });

    await expect(
      fetchActivityReviews({ activityId: "activity-1", limit: 3, offset: 0 }),
    ).rejects.toThrow("database error");
  });
});
