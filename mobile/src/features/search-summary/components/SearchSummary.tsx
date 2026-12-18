import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AiLabel } from "@/components/AiLabel";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useSearchSummary } from "../hooks/useSearchSummary";
import { summaryFilterLabels } from "../summaryFilters";
import { type SearchSummaryFilters } from "../types";

type SearchSummaryProps = {
  filters: SearchSummaryFilters;
  // True when the results are loaded and there is at least one
  enabled: boolean;
};

// The block while the summary is being written
function SummaryPlaceholder() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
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

// A summary that could not be written: why, and a button to try again when
// trying again can help (not after the limit of summaries)
function SummaryMessage({
  message,
  onRetry,
}: Readonly<{ message: string; onRetry?: () => void }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <AiLabel text={t("aiSummary")} />
      <Text style={styles.muted}>{message}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("tryTheAiSummaryAgain")}
          onPress={onRetry}
          hitSlop={8}
          style={styles.retry}
        >
          <Text style={styles.link}>{t("tryAgain")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// What the summary is based on, and how it is written (#262)
function SummaryDetails({
  activityCount,
  filters,
}: Readonly<{ activityCount: number | null; filters: SearchSummaryFilters }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { label } = useCategoryLabels();
  const [showHow, setShowHow] = useState(false);
  const filterLabels = summaryFilterLabels(filters, label);

  let basedOn: string | null = null;
  if (activityCount === 1) basedOn = t("basedOnOneActivity");
  else if (activityCount !== null) {
    basedOn = t("basedOnCountActivities", { count: activityCount });
  }

  return (
    <View style={styles.details}>
      {basedOn ? <Text style={styles.basedOn}>{basedOn}</Text> : null}
      <Text style={styles.muted}>
        {filterLabels.length > 0
          ? t("summaryFilters", { filters: filterLabels.join(" · ") })
          : t("summaryWithoutFilters")}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showHow }}
        onPress={() => setShowHow((shown) => !shown)}
        hitSlop={8}
      >
        <Text style={styles.link}>{t("howIsThisGenerated")}</Text>
      </Pressable>
      {showHow ? (
        <Text style={styles.note}>{t("howTheAiSummaryIsGenerated")}</Text>
      ) : null}
    </View>
  );
}

// Short AI summary above the search results. The results never wait for it.
// It says how many activities and which filters it was written from, how it
// is generated, and, when there is no summary, why (#262).
export function SearchSummary({ filters, enabled }: Readonly<SearchSummaryProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const summary = useSearchSummary(filters, enabled);
  const retry = () => void summary.refetch();

  if (!enabled) {
    return null;
  }
  // Also while trying again after an error or a missing summary
  const retrying = summary.isFetching && summary.data?.status !== "READY";
  if (summary.isPending || retrying) {
    return <SummaryPlaceholder />;
  }
  if (summary.isError) {
    return (
      <SummaryMessage
        message={t("theAiSummaryIsNotAvailableNow")}
        onRetry={retry}
      />
    );
  }

  const result = summary.data;
  switch (result.status) {
    case "NO_RESULTS":
      return <SummaryMessage message={t("nothingToSummariseForThisSearch")} />;
    case "RATE_LIMITED":
      return <SummaryMessage message={t("tooManyAiSummariesTryLater")} />;
    case "UNAVAILABLE":
      return (
        <SummaryMessage
          message={t("theAiSummaryIsNotAvailableNow")}
          onRetry={retry}
        />
      );
    case "READY":
      return (
        <View style={styles.card}>
          <AiLabel text={t("aiSummary")} />
          <Text style={styles.text}>{result.summary}</Text>
          <SummaryDetails
            activityCount={result.activityCount}
            filters={filters}
          />
          <Text style={styles.note}>
            {t("writtenByAiFromTheseResultsCheck")}
          </Text>
        </View>
      );
  }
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
    details: { gap: 4 },
    basedOn: { color: colors.text, fontWeight: "700", fontSize: 13 },
    muted: { color: colors.textMuted, fontSize: 13 },
    link: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
    retry: { alignSelf: "flex-start" },
    note: { color: colors.textMuted, fontSize: 12, fontStyle: "italic" },
    line: {
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.surface,
    },
    shortLine: { width: "60%" },
  });
