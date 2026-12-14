import { randomUUID } from "expo-crypto";

import { PHOTO_UPLOAD_ERROR } from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import {
  MARKETPLACE_ITEM,
  MARKETPLACE_ITEM_ROW,
  VALID_MARKETPLACE_ITEM_FORM as FORM,
} from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryBuilderMock,
  type QueryBuilderMock,
} from "@/test-utils/supabaseQueryMock";

import { ITEM_NOT_EDITABLE_ERROR } from "../saveErrors";
import { changeMarketplaceItemStatus } from "./changeMarketplaceItemStatus";
import { createMarketplaceItem } from "./createMarketplaceItem";
import { deleteMarketplaceItem } from "./deleteMarketplaceItem";
import { fetchMarketplaceItem } from "./fetchMarketplaceItem";
import { fetchMarketplaceItemDetail } from "./fetchMarketplaceItemDetail";
import { fetchMyMarketplaceItems } from "./fetchMyMarketplaceItems";
import { updateMarketplaceItem } from "./updateMarketplaceItem";

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
    storage: { from: jest.fn() },
  },
}));
jest.mock("expo-crypto", () => ({ randomUUID: jest.fn() }));

const DATABASE_ERROR = { message: "database error" };

const bucket = { upload: jest.fn(), remove: jest.fn() };

function mockQuery(
  result: Parameters<typeof createQueryBuilderMock>[0],
): QueryBuilderMock {
  const builder = createQueryBuilderMock(result);
  jest
    .mocked(supabase.from)
    .mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
  return builder;
}

function mockLoggedInUser(id: string | null) {
  jest.mocked(supabase.auth.getUser).mockResolvedValue({
    data: { user: id === null ? null : { id } },
    error: null,
  } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);
}

beforeEach(() => {
  jest.resetAllMocks();
  mockLoggedInUser("seller-1");
  jest.mocked(randomUUID).mockReturnValue("uuid-1");
  jest.mocked(supabase.storage.from).mockReturnValue(bucket as never);
  bucket.upload.mockResolvedValue({ error: null });
  bucket.remove.mockResolvedValue({ error: null });
  globalThis.fetch = jest.fn().mockResolvedValue({
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
  }) as never;
});

describe("createMarketplaceItem", () => {
  it("uploads the new photos and inserts the item with all the paths", async () => {
    const builder = mockQuery({ data: { id: "item-9" }, error: null });

    await expect(createMarketplaceItem(FORM)).resolves.toBe("item-9");

    expect(supabase.from).toHaveBeenCalledWith("marketplace_items");
    expect(builder.insert).toHaveBeenCalledWith({
      title: "Football shirt",
      description: null,
      price: 12,
      category: "football",
      type: "clothing",
      clothing_size: "8y",
      shoe_size: null,
      photos: ["seller-1/photo-a.jpg", "seller-1/uuid-1.jpg"],
    });
  });

  it("deletes the uploaded photos when the insert fails", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(createMarketplaceItem(FORM)).rejects.toThrow("database error");

    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/uuid-1.jpg"]);
  });

  it("does not upload anything when the form was not validated", async () => {
    await expect(
      createMarketplaceItem({ ...FORM, price: null }),
    ).rejects.toThrow("must be validated");

    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it("fails when there is no session", async () => {
    mockLoggedInUser(null);

    await expect(createMarketplaceItem(FORM)).rejects.toThrow(
      "You must be logged in",
    );
  });

  it("reports a photo that could not be uploaded", async () => {
    bucket.upload.mockResolvedValue({ error: { message: "storage error" } });

    await expect(createMarketplaceItem(FORM)).rejects.toThrow(
      PHOTO_UPLOAD_ERROR,
    );
  });
});

describe("updateMarketplaceItem", () => {
  const INPUT = {
    id: "item-1",
    form: FORM,
    previousPhotos: ["seller-1/photo-a.jpg", "seller-1/photo-b.jpg"],
  };

  it("updates the item and deletes only the photos that were removed", async () => {
    const builder = mockQuery({ data: [{ id: "item-1" }], error: null });

    await updateMarketplaceItem(INPUT);

    expect(builder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        photos: ["seller-1/photo-a.jpg", "seller-1/uuid-1.jpg"],
      }),
    );
    expect(builder.eq).toHaveBeenCalledWith("id", "item-1");
    expect(builder.select).toHaveBeenCalledWith("id");
    expect(bucket.remove).toHaveBeenCalledTimes(1);
    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/photo-b.jpg"]);
  });

  it("deletes the uploaded photos and keeps the old ones when nothing changed", async () => {
    mockQuery({ data: [], error: null });

    await expect(updateMarketplaceItem(INPUT)).rejects.toThrow(
      ITEM_NOT_EDITABLE_ERROR,
    );

    expect(bucket.remove).toHaveBeenCalledTimes(1);
    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/uuid-1.jpg"]);
  });

  it("deletes the uploaded photos when the update fails", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(updateMarketplaceItem(INPUT)).rejects.toThrow(
      "database error",
    );

    expect(bucket.remove).toHaveBeenCalledWith(["seller-1/uuid-1.jpg"]);
  });
});

describe("fetchMarketplaceItem", () => {
  it("returns the item", async () => {
    const builder = mockQuery({ data: MARKETPLACE_ITEM_ROW, error: null });

    await expect(fetchMarketplaceItem("item-1")).resolves.toEqual(
      MARKETPLACE_ITEM,
    );
    expect(builder.eq).toHaveBeenCalledWith("id", "item-1");
  });

  it("throws the database error", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(fetchMarketplaceItem("item-1")).rejects.toThrow(
      "database error",
    );
  });
});

describe("fetchMarketplaceItemDetail", () => {
  it("returns the item of the logged-in seller as mine", async () => {
    const builder = mockQuery({ data: MARKETPLACE_ITEM_ROW, error: null });

    await expect(fetchMarketplaceItemDetail("item-1")).resolves.toEqual({
      item: MARKETPLACE_ITEM,
      isMine: true,
    });
    expect(builder.eq).toHaveBeenCalledWith("id", "item-1");
    expect(builder.maybeSingle).toHaveBeenCalled();
  });

  it("returns the item of another family as not mine", async () => {
    mockLoggedInUser("buyer-1");
    mockQuery({ data: MARKETPLACE_ITEM_ROW, error: null });

    await expect(fetchMarketplaceItemDetail("item-1")).resolves.toEqual({
      item: MARKETPLACE_ITEM,
      isMine: false,
    });
  });

  it("returns null when the item cannot be read", async () => {
    mockQuery({ data: null, error: null });

    await expect(fetchMarketplaceItemDetail("item-1")).resolves.toBeNull();
  });

  it("throws the database error", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(fetchMarketplaceItemDetail("item-1")).rejects.toThrow(
      "database error",
    );
  });
});

describe("fetchMyMarketplaceItems", () => {
  it("returns the items of the seller, published first and newest first", async () => {
    const builder = mockQuery({ data: [MARKETPLACE_ITEM_ROW], error: null });

    await expect(fetchMyMarketplaceItems()).resolves.toEqual([
      MARKETPLACE_ITEM,
    ]);
    expect(builder.eq).toHaveBeenCalledWith("seller_id", "seller-1");
    expect(builder.order).toHaveBeenNthCalledWith(1, "status", {
      ascending: true,
    });
    expect(builder.order).toHaveBeenNthCalledWith(2, "created_at", {
      ascending: false,
    });
  });

  it("throws the database error", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(fetchMyMarketplaceItems()).rejects.toThrow("database error");
  });
});

describe("changeMarketplaceItemStatus", () => {
  it("changes only the status of the item", async () => {
    const builder = mockQuery({ data: [{ id: "item-1" }], error: null });

    await changeMarketplaceItemStatus({ id: "item-1", status: "sold" });

    expect(supabase.from).toHaveBeenCalledWith("marketplace_items");
    expect(builder.update).toHaveBeenCalledWith({ status: "sold" });
    expect(builder.eq).toHaveBeenCalledWith("id", "item-1");
    expect(builder.select).toHaveBeenCalledWith("id");
  });

  it("fails when no item was changed", async () => {
    mockQuery({ data: [], error: null });

    await expect(
      changeMarketplaceItemStatus({ id: "item-1", status: "published" }),
    ).rejects.toThrow(ITEM_NOT_EDITABLE_ERROR);
  });

  it("throws the database error", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(
      changeMarketplaceItemStatus({ id: "item-1", status: "sold" }),
    ).rejects.toThrow("database error");
  });
});

describe("deleteMarketplaceItem", () => {
  it("deletes the item and then the photos it had", async () => {
    const builder = mockQuery({
      data: [{ photos: ["seller-1/photo-a.jpg", "seller-1/photo-b.jpg"] }],
      error: null,
    });

    await deleteMarketplaceItem("item-1");

    expect(supabase.from).toHaveBeenCalledWith("marketplace_items");
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "item-1");
    expect(builder.select).toHaveBeenCalledWith("photos");
    expect(bucket.remove).toHaveBeenCalledWith([
      "seller-1/photo-a.jpg",
      "seller-1/photo-b.jpg",
    ]);
  });

  it("keeps the photos when no item was deleted", async () => {
    mockQuery({ data: [], error: null });

    await expect(deleteMarketplaceItem("item-1")).rejects.toThrow(
      "cannot delete",
    );
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("keeps the photos when deleting fails", async () => {
    mockQuery({ data: null, error: DATABASE_ERROR });

    await expect(deleteMarketplaceItem("item-1")).rejects.toThrow(
      "database error",
    );
    expect(bucket.remove).not.toHaveBeenCalled();
  });
});
