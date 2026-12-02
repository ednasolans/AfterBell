import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { useActiveProfile } from "../context/ActiveProfileProvider";
import { ProfileSwitchModal } from "./ProfileSwitchModal";

export function ActiveProfileSelector() {
  const { t } = useTranslation();
  const { activeProfile, isLoading, isError } = useActiveProfile();

  const [visible, setVisible] = useState(false);

  if (isLoading) {
    return <ActivityIndicator accessibilityLabel={t("loadingProfiles")} />;
  }

  if (isError) {
    return <Text style={styles.placeholder}>{t("profilesUnavailable")}</Text>;
  }

  if (!activeProfile) {
    return <Text style={styles.placeholder}>{t("noProfiles")}</Text>;
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("activeProfileNameChangeProfile", {
          name: activeProfile.first_name,
        })}
        onPress={() => setVisible(true)}
        style={styles.headerButton}
      >
        <Text numberOfLines={1} style={styles.headerText}>
          {activeProfile.first_name} ▾
        </Text>
      </Pressable>

      <ProfileSwitchModal visible={visible} onClose={() => setVisible(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  headerButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    maxWidth: 155,
  },
  headerText: {
    color: "#1F2937",
    fontSize: 15,
    fontWeight: "600",
  },
  placeholder: {
    color: "#6B7280",
    fontSize: 12,
  },
});
