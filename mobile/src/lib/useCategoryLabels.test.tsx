import { act, renderHook } from "@testing-library/react-native";
import { type ReactNode } from "react";

import { type Category } from "./categories";
import { i18n } from "./i18n/i18n";
import { CategoryCatalogue, useCategoryLabels } from "./useCategoryLabels";

const catalogue: Category[] = [
  {
    name: "football",
    type: "collective",
    labels: { en: "Football", ca: "Futbol base", es: "Fútbol base" },
  },
  {
    name: "chess",
    type: "individual",
    labels: { en: "Chess", ca: "Escacs", es: "Ajedrez" },
  },
];

function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <CategoryCatalogue.Provider value={catalogue}>
      {children}
    </CategoryCatalogue.Provider>
  );
}

afterEach(async () => {
  await act(() => i18n.changeLanguage("en"));
});

it("switches database labels and sort order while keeping category slugs", async () => {
  const { result } = await renderHook(useCategoryLabels, { wrapper });

  expect(result.current.label("football")).toBe("Football");
  await act(() => i18n.changeLanguage("ca"));
  expect(result.current.options()).toEqual([
    { value: "chess", label: "Escacs" },
    { value: "football", label: "Futbol base" },
  ]);
  await act(() => i18n.changeLanguage("es"));
  expect(result.current.options([{ name: "football" }])).toEqual([
    { value: "football", label: "Fútbol base" },
  ]);
});

it("uses the bundled labels while the database catalogue is unavailable", async () => {
  const { result } = await renderHook(useCategoryLabels);

  await act(() => i18n.changeLanguage("ca"));
  expect(result.current.label("swimming")).toBe("Natació");
  expect(result.current.label("board_games")).toBe("Board games");
});
