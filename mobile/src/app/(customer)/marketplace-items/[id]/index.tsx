import { router, Stack, useLocalSearchParams } from "expo-router";

import { MarketplaceChatButton } from "@/features/chat/components/StartChatButton";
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
        renderFooter={(item) =>
          item.status === "published" ? (
            <MarketplaceChatButton
              sourceId={item.id}
              onOpen={(id) =>
                router.push({
                  pathname: "/conversations/[id]",
                  params: { id, context: "marketplace" },
                })
              }
            />
          ) : null
        }
      />
    </>
  );
}
