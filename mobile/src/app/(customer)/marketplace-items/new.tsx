import { router } from "expo-router";

import { MarketplaceItemForm } from "@/features/marketplace/components/MarketplaceItemForm";
import { useCreateMarketplaceItem } from "@/features/marketplace/hooks/useCreateMarketplaceItem";

export default function NewMarketplaceItemScreen() {
  const createItem = useCreateMarketplaceItem();

  return (
    <MarketplaceItemForm
      submitLabel="Publish item"
      onSubmit={createItem.mutateAsync}
      isSaving={createItem.isPending}
      saveError={createItem.error}
      onSaved={() => router.back()}
    />
  );
}
