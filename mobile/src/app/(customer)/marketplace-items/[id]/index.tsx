import { router, Stack, useLocalSearchParams } from "expo-router";

import { ContactSellerButton } from "@/features/marketplace/components/ContactSellerButton";
import { MarketplaceItemDetail } from "@/features/marketplace/components/MarketplaceItemDetail";
import { useMarketplaceItemDetail } from "@/features/marketplace/hooks/useMarketplaceItemDetail";

export default function MarketplaceItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Same query as the detail: TanStack Query fetches it once
  const { data } = useMarketplaceItemDetail(id);

  return (
    <>
      <Stack.Screen options={{ title: data?.item.title ?? "" }} />
      <MarketplaceItemDetail
        id={id}
        onEdit={() =>
          router.push({
            pathname: "/marketplace-items/[id]/edit",
            params: { id },
          })
        }
        onDeleted={() => router.back()}
        // Provisional until #227: it only opens the Chat tab
        renderFooter={() => (
          <ContactSellerButton onPress={() => router.navigate("/chat")} />
        )}
      />
    </>
  );
}
