import { act, renderHook } from "@testing-library/react-native";

import { type AgeBounds } from "@/lib/ages";
import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";

import { useProfileSearchFilters } from "./useProfileSearchFilters";

async function renderFilters(profileAges: AgeBounds | null) {
  return renderHook(
    ({ ages }: { ages: AgeBounds | null }) => useProfileSearchFilters(ages),
    { initialProps: { ages: profileAges } },
  );
}

describe("useProfileSearchFilters", () => {
  it("starts without filters when no profile is explored", async () => {
    const { result } = await renderFilters(null);

    expect(result.current[0]).toEqual(NO_SEARCH_FILTERS);
  });

  it("starts with the ages of the profile", async () => {
    const { result } = await renderFilters({ ageMin: 6, ageMax: 6 });

    expect(result.current[0]).toEqual({
      ...NO_SEARCH_FILTERS,
      ageMin: 6,
      ageMax: 6,
    });
  });

  it("lets the customer remove the age filter", async () => {
    const { result } = await renderFilters({ ageMin: 6, ageMax: 6 });

    await act(() =>
      result.current[1]((current) => ({
        ...current,
        ageMin: null,
        ageMax: null,
      })),
    );

    expect(result.current[0]).toEqual(NO_SEARCH_FILTERS);
  });

  it("applies the ages of a new profile and keeps the other filters", async () => {
    const { result, rerender } = await renderFilters({ ageMin: 6, ageMax: 6 });
    await act(() =>
      result.current[1]((current) => ({ ...current, categories: ["music"] })),
    );

    await rerender({ ages: { ageMin: 9, ageMax: 12 } });

    expect(result.current[0]).toEqual({
      ...NO_SEARCH_FILTERS,
      categories: ["music"],
      ageMin: 9,
      ageMax: 12,
    });
  });

  it("keeps the age filter when the profile is no longer explored", async () => {
    const { result, rerender } = await renderFilters({ ageMin: 6, ageMax: 6 });

    await rerender({ ages: null });

    expect(result.current[0]).toMatchObject({ ageMin: 6, ageMax: 6 });
  });
});
