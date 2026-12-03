import { createContext, useContext } from "react";
import { useTranslation } from "react-i18next";

import { categoryLabel, categoryOptions } from "./activityCategories";
import { type Category } from "./categories";
import { resolveLanguage } from "./i18n/language";

export const CategoryCatalogue = createContext<readonly Category[] | undefined>(
  undefined,
);

export function useCategoryLabels() {
  const catalogue = useContext(CategoryCatalogue);
  const { i18n } = useTranslation();
  const language = resolveLanguage(i18n.resolvedLanguage, []);

  return {
    label: (name: string) => categoryLabel(name, language, catalogue),
    options: (
      categories: readonly { name: string }[] | undefined = catalogue,
    ) => categoryOptions(categories, language, catalogue),
  };
}
