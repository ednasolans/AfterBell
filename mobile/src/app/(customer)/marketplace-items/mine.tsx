import { router } from "expo-router";

import { MyMarketplaceItems } from "@/features/marketplace/components/MyMarketplaceItems";

export default function MyMarketplaceItemsScreen() {
  return (
    <MyMarketplaceItems
      onCreate={() => router.push("/marketplace-items/new")}
      onOpen={(id) =>
        router.push({ pathname: "/marketplace-items/[id]", params: { id } })
      }
      onEdit={(id) =>
        router.push({
          pathname: "/marketplace-items/[id]/edit",
          params: { id },
        })
      }
    />
  );
}
