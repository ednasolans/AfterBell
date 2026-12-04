import { router } from "expo-router";
import { useTranslation } from "react-i18next";

import { MarketplaceItemForm } from "@/features/marketplace/components/MarketplaceItemForm";
import { useCreateMarketplaceItem } from "@/features/marketplace/hooks/useCreateMarketplaceItem";

export default function NewMarketplaceItemScreen() {
  const { t } = useTranslation();
  const createItem = useCreateMarketplaceItem();

  return (
    <MarketplaceItemForm
      submitLabel={t("publishItem")}
      onSubmit={createItem.mutateAsync}
      isSaving={createItem.isPending}
      saveError={createItem.error}
      onSaved={() => router.back()}
    />
  );
}
