import { router } from "expo-router";

import { MyMarketplaceItems } from "@/features/marketplace/components/MyMarketplaceItems";

// Until the search (#184) exists, the tab shows the family's own items
export default function MarketplaceScreen() {
  return (
    <MyMarketplaceItems
      onCreate={() => router.push("/marketplace-items/new")}
      onEdit={(id) =>
        router.push({
          pathname: "/marketplace-items/[id]/edit",
          params: { id },
        })
      }
    />
  );
}
