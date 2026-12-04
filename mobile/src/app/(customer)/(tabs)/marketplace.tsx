import { router } from "expo-router";

import { MarketplaceSearch } from "@/features/marketplace/components/MarketplaceSearch";

export default function MarketplaceScreen() {
  return (
    <MarketplaceSearch
      onCreate={() => router.push("/marketplace-items/new")}
      onOpenMine={() => router.push("/marketplace-items/mine")}
    />
  );
}
