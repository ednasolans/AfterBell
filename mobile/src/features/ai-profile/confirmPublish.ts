import { Alert } from "react-native";

import { tr } from "@/lib/i18n/i18n";

import { type ProviderProfile } from "./types";

// Human review: nothing written by the AI is published without this
// confirmation. It says whether it is the first version or replaces one.
export function confirmPublish(
  profile: ProviderProfile,
  onPublish: () => void | Promise<void>,
) {
  Alert.alert(
    tr("publishYourProfile"),
    profile.approvedHeadline === null
      ? tr("familiesWillBeAbleToSeeIt")
      : tr("familiesWillSeeThisVersionInsteadOf"),
    [
      { text: tr("cancel"), style: "cancel" },
      { text: tr("publish"), onPress: onPublish },
    ],
  );
}
