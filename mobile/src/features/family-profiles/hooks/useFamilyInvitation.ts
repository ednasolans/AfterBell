import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Share } from "react-native";

import { tr } from "@/lib/i18n/i18n";

import {
  acceptFamilyInvitation,
  createFamilyInvitation,
  familyInvitationLink,
} from "../api/familyInvitations";

// Creates a link and opens the share menu of the phone (WhatsApp, email...)
export function useInviteToFamily() {
  return useMutation({
    mutationFn: async () => {
      const link = familyInvitationLink(await createFamilyInvitation());
      await Share.share({ message: tr("joinMyFamilyOnAfterBell", { link }) });
    },
  });
}

export function useJoinFamily() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acceptFamilyInvitation,
    // Profiles, town, favourites and recommendations all belong to the family
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
