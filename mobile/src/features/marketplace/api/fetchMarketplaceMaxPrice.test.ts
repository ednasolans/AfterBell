import { fetchMarketplaceMaxPrice } from "./fetchMarketplaceMaxPrice";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string) => mockRpc(name) },
}));

beforeEach(() => mockRpc.mockReset());

describe("fetchMarketplaceMaxPrice", () => {
  it("returns the highest published price", async () => {
    mockRpc.mockResolvedValue({ data: 61, error: null });

    await expect(fetchMarketplaceMaxPrice()).resolves.toBe(61);

    expect(mockRpc).toHaveBeenCalledWith("marketplace_max_price");
  });

  it("returns null when nothing is published", async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });

    await expect(fetchMarketplaceMaxPrice()).resolves.toBeNull();
  });

  it("throws the database error", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(fetchMarketplaceMaxPrice()).rejects.toThrow("boom");
  });
});
