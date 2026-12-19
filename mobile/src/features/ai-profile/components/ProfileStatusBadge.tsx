import { useTranslation } from "react-i18next";
import { StyleSheet, Text } from "react-native";

import { PROFILE_STATUS_LABEL_KEYS, type ProfileStatus } from "../types";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type ProfileStatusBadgeProps = { status: ProfileStatus };

export function ProfileStatusBadge({ status }: Readonly<ProfileStatusBadgeProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const label = t(PROFILE_STATUS_LABEL_KEYS[status]);
  return (
    <Text
      style={[
        styles.badge,
        status === "approved" ? styles.published : styles.draft,
      ]}
      accessibilityLabel={t("statusStatus", { status: label })}
    >
      {label}
    </Text>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    badge: {
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      fontSize: 12,
      fontWeight: "600",
      marginBottom: 12,
      overflow: "hidden",
    },
    draft: { backgroundColor: colors.warningSoft, color: colors.warning },
    published: { backgroundColor: colors.successSoft, color: colors.success },
  });
