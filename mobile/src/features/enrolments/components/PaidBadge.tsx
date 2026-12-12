import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { formatDate } from "@/lib/dates";
import { colors } from "@/theme/colors";

// "Paid on 10/12/2026", with an icon so it does not rely on colour alone
export function PaidBadge({ paidAt }: Readonly<{ paidAt: string }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.badge}>
      <Ionicons name="card-outline" size={16} color={colors.primaryDark} />
      <Text style={styles.text}>
        {t("paidOnDate", { date: formatDate(paidAt.slice(0, 10)) })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 4,
  },
  text: { color: colors.primaryDark, fontWeight: "800", fontSize: 13 },
});
