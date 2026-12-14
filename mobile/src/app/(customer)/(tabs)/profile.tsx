import { router, useLocalSearchParams } from "expo-router";

import { FavouritesList } from "@/features/catalog/components/FavouritesList";
import { EnrolmentChatButton } from "@/features/chat/components/StartChatButton";
import { MyEnrolmentRequestsList } from "@/features/enrolments/components/MyEnrolmentRequestsList";
import { ProfileTabs } from "@/features/profile/components/ProfileTabs";
import { toProfileTab } from "@/features/profile/profileTabs";

export default function ProfileScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();

  return (
    <ProfileTabs
      selected={toProfileTab(tab)}
      onSelect={(next) => router.setParams({ tab: next })}
      favourites={
        <FavouritesList
          onOpen={(id) =>
            router.push({ pathname: "/activities/[id]", params: { id } })
          }
          onExplore={() => router.navigate("/customer-home")}
        />
      }
      requests={
        <MyEnrolmentRequestsList
          renderChatAction={(requestId) => (
            <EnrolmentChatButton
              sourceId={requestId}
              onOpen={(id) =>
                router.push({
                  pathname: "/conversations/[id]",
                  params: { id, context: "enrolment" },
                })
              }
            />
          )}
          onExplore={() => router.navigate("/customer-home")}
          onReview={(activityId) =>
            router.push({
              pathname: "/activities/[id]/review",
              params: { id: activityId },
            })
          }
        />
      }
    />
  );
}
