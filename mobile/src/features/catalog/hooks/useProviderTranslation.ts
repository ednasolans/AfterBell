import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { resolveLanguage } from "@/lib/i18n/language";

import { fetchProviderTranslation } from "../api/fetchProviderTranslation";
import { type CatalogProvider } from "../types";

export function useProviderTranslation({ id, description }: CatalogProvider) {
  const { i18n } = useTranslation();
  const locale = resolveLanguage(i18n.resolvedLanguage, []);
  return useQuery({
    queryKey: ["provider-translation", id, locale, description],
    queryFn: ({ signal }) =>
      fetchProviderTranslation(id, description, locale, signal),
    staleTime: Infinity,
    retry: false,
  });
}
