import { router, useLocalSearchParams } from "expo-router";

import { EditMarketplaceItem } from "@/features/marketplace/components/EditMarketplaceItem";

export default function EditMarketplaceItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <EditMarketplaceItem id={id} onSaved={() => router.back()} />;
}
