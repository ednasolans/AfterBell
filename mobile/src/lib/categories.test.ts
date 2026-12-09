import { fetchCategories } from "@/lib/categories";
import { supabase } from "@/lib/supabase";
import { createQueryBuilderMock } from "@/test-utils/supabaseQueryMock";

// Replace the real client: tests must not need a database
jest.mock("@/lib/supabase", () => ({
  supabase: { from: jest.fn() },
}));

function mockQuery(result: Parameters<typeof createQueryBuilderMock>[0]) {
  const builder = createQueryBuilderMock(result);
  jest
    .mocked(supabase.from)
    .mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
  return builder;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("fetchCategories", () => {
  it("returns the slugs and the three database labels", async () => {
    const query = mockQuery({
      data: [
        {
          name: "board_games",
          category_type: "collective",
          label_ca: "Jocs de taula",
          label_es: "Juegos de mesa",
          label_en: "Board games",
        },
      ],
      error: null,
    });

    await expect(fetchCategories()).resolves.toEqual([
      {
        name: "board_games",
        type: "collective",
        labels: {
          ca: "Jocs de taula",
          es: "Juegos de mesa",
          en: "Board games",
        },
      },
    ]);
    expect(supabase.from).toHaveBeenCalledWith("categories");
    expect(query.select).toHaveBeenCalledWith(
      "name, category_type, label_ca, label_es, label_en",
    );
  });

  it("returns an empty list when the catalogue is empty", async () => {
    mockQuery({ data: [], error: null });

    await expect(fetchCategories()).resolves.toEqual([]);
  });

  it("throws the Supabase error", async () => {
    mockQuery({ data: null, error: { message: "permission denied" } });

    await expect(fetchCategories()).rejects.toThrow("permission denied");
  });
});
