import { router } from "expo-router";

import { useAccount } from "@/features/auth/useAccount";
import { MarketplaceChatButton } from "@/features/chat/components/StartChatButton";
import { MarketplaceSearch } from "@/features/marketplace/components/MarketplaceSearch";

export default function MarketplaceScreen() {
  const userId = useAccount().session?.user.id;
  return (
    <MarketplaceSearch
      renderItemAction={(item) =>
        userId && item.sellerId !== userId && item.status === "published" ? (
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
      onCreate={() => router.push("/marketplace-items/new")}
      onOpenMine={() => router.push("/marketplace-items/mine")}
    />
  );
}
