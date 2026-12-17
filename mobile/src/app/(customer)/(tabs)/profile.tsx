import { router, useLocalSearchParams } from "expo-router";
import { type ReactNode } from "react";

import { FavouritesList } from "@/features/catalog/components/FavouritesList";
import { EnrolmentChatButton } from "@/features/chat/components/StartChatButton";
import { MyEnrolmentRequestsList } from "@/features/enrolments/components/MyEnrolmentRequestsList";
import { ProfileTabs } from "@/features/profile/components/ProfileTabs";
import { toProfileTab } from "@/features/profile/profileTabs";

function openConversation(id: string) {
  router.push({
    pathname: "/conversations/[id]",
    params: { id, context: "enrolment" },
  });
}

function renderChatAction(requestId: string): ReactNode {
  return <EnrolmentChatButton sourceId={requestId} onOpen={openConversation} />;
}

function exploreActivities() {
  router.navigate("/customer-home");
}

function reviewActivity(activityId: string) {
  router.push({
    pathname: "/activities/[id]/review",
    params: { id: activityId },
  });
}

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
          onExplore={exploreActivities}
        />
      }
      requests={
        <MyEnrolmentRequestsList
          section="requests"
          renderChatAction={renderChatAction}
          onExplore={exploreActivities}
          onReview={reviewActivity}
        />
      }
      enrolments={
        <MyEnrolmentRequestsList
          section="enrolments"
          renderChatAction={renderChatAction}
          onExplore={exploreActivities}
          onReview={reviewActivity}
        />
      }
    />
  );
}
