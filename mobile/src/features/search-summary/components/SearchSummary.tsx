import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { AiLabel } from "@/components/AiLabel";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useSearchSummary } from "../hooks/useSearchSummary";
import { type SearchSummaryFilters } from "../types";

type SearchSummaryProps = {
  filters: SearchSummaryFilters;
  // True when the results are loaded and there is at least one
  enabled: boolean;
};

// Short AI summary above the search results. The results never wait for it:
// while it loads there is a placeholder, and if there is no summary the block
// disappears without an error.
export function SearchSummary({ filters, enabled }: SearchSummaryProps) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const summary = useSearchSummary(filters, enabled);

  if (!enabled) {
    return null;
  }

  if (summary.isPending) {
    return (
      <View
        style={styles.card}
        accessible
        accessibilityLabel={t("writingAnAiSummaryOfTheResults")}
      >
        <AiLabel text={t("aiSummary")} />
        <View style={styles.line} />
        <View style={[styles.line, styles.shortLine]} />
      </View>
    );
  }

  if (summary.data?.status !== "READY") {
    return null;
  }

  return (
    <View style={styles.card}>
      <AiLabel text={t("aiSummary")} />
      <Text style={styles.text}>{summary.data.summary}</Text>
      <Text style={styles.note}>{t("writtenByAiFromTheseResultsCheck")}</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      gap: 8,
      padding: 14,
      marginBottom: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.primarySoft,
    },
    text: { color: colors.text, lineHeight: 21 },
    note: { color: colors.textMuted, fontSize: 12, fontStyle: "italic" },
    line: {
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.surface,
    },
    shortLine: { width: "60%" },
  });
