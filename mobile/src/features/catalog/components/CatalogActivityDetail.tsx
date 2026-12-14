import { useProviderTranslation } from "../hooks/useProviderTranslation";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { formatTimeSlot } from "@/lib/schedule";
import { useTranslation } from "react-i18next";
import { type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { RatingSummary } from "@/components/RatingSummary";
import { isFinished } from "@/lib/activity";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  formatActivityPrice,
  formatAgeRanges,
  formatDateRange,
} from "@/lib/activityFormat";
import { useCatalogActivity } from "../hooks/useCatalogActivity";
import { type CatalogActivityDetail as Detail } from "../types";
import { FavouriteButton } from "./FavouriteButton";

type DetailRowProps = { label: string; value: string };

function DetailRow({ label, value }: Readonly<DetailRowProps>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

type CatalogActivityDetailProps = {
  id: string;
  // Extra content under the activity, e.g. the enrolment request (another feature)
  renderFooter?: (detail: Detail) => ReactNode;
};

export function CatalogActivityDetail({
  id,
  renderFooter,
}: Readonly<CatalogActivityDetailProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const query = useCatalogActivity(id);
  const ratings = useActivityRatings([id]);

  if (query.isPending) {
    return <LoadingView />;
  }

  if (query.isError) {
    return (
      <ErrorView
        message={t("theActivityCouldNotBeLoaded")}
        onRetry={() => query.refetch()}
      />
    );
  }

  if (!query.data) {
    return (
      <Text style={styles.notFound}>
        {t("thisActivityIsNoLongerAvailable")}
      </Text>
    );
  }

  const { activity, isFavourite } = query.data;
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{activity.title}</Text>
        <FavouriteButton
          activityId={activity.id}
          activityTitle={activity.title}
          isFavourite={isFavourite}
        />
      </View>
      <RatingSummary variant="full" rating={ratingOf(ratings, id)} />
      {activity.description ? (
        <Text style={styles.description}>{activity.description}</Text>
      ) : null}

      <ActivityFacts detail={query.data} />
      <ProviderSection provider={query.data.provider} />

      {renderFooter?.(query.data)}
    </ScrollView>
  );
}

// Type, dates, ages, schedule, price, category, address and places
function ActivityFacts({ detail }: Readonly<{ detail: Detail }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { label: categoryLabel } = useCategoryLabels();
  const { activity, address, enrolledCount } = detail;
  const dates = formatDateRange(activity.startDate, activity.endDate);
  return (
    <>
      {activity.type === "temporary" ? (
        <Text style={styles.typeLabel}>{t("temporaryActivity")}</Text>
      ) : null}
      {activity.isTutor ? (
        <Text style={styles.typeLabel}>{t("privateTutoring")}</Text>
      ) : null}
      {isFinished(activity) ? (
        <Text style={styles.finished}>{t("thisActivityHasFinished")}</Text>
      ) : null}
      {dates ? <DetailRow label={t("dates")} value={dates} /> : null}

      <DetailRow
        label={t("ages")}
        value={formatAgeRanges(activity.targetAgeRanges)}
      />
      {activity.schedule.length > 0 ? (
        <DetailRow
          label={t("schedule")}
          value={activity.schedule
            .map((slot) => formatTimeSlot(slot))
            .join(", ")}
        />
      ) : null}
      <DetailRow
        label={t("price")}
        value={formatActivityPrice(activity.price, activity.pricePeriod)}
      />
      <DetailRow
        label={t("category")}
        value={categoryLabel(activity.category)}
      />
      {activity.category === "language" && activity.languages.length > 0 ? (
        <DetailRow
          label={t("languages")}
          value={activity.languages
            .map(({ language, level }) => `${language} (${level})`)
            .join(", ")}
        />
      ) : null}
      {address ? <DetailRow label={t("address")} value={address} /> : null}
      {enrolledCount === null ? null : (
        <EnrolmentRows
          enrolledCount={enrolledCount}
          maxParticipants={activity.maxParticipants}
        />
      )}
    </>
  );
}

type EnrolmentRowsProps = {
  enrolledCount: number;
  maxParticipants: number | null;
};

// "Enrolled: 3 of 10" and "Places left: 7", or "3 (no limit)"
function EnrolmentRows({
  enrolledCount,
  maxParticipants,
}: Readonly<EnrolmentRowsProps>) {
  const { t } = useTranslation();
  if (maxParticipants === null) {
    return (
      <DetailRow
        label={t("enrolled")}
        value={t("countNoLimit", { count: enrolledCount })}
      />
    );
  }
  return (
    <>
      <DetailRow
        label={t("enrolled")}
        value={t("countOfTotal", {
          count: enrolledCount,
          total: maxParticipants,
        })}
      />
      <DetailRow
        label={t("placesLeft")}
        value={String(Math.max(0, maxParticipants - enrolledCount))}
      />
    </>
  );
}

// The approved profile of the provider and its contact details
function ProviderSection({
  provider,
}: Readonly<{ provider: Detail["provider"] }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { contact } = provider;
  const translation = useProviderTranslation(provider);
  return (
    <>
      <Text style={styles.sectionTitle}>{t("provider")}</Text>
      {contact ? <Text style={styles.providerName}>{contact.name}</Text> : null}
      <Text style={styles.headline}>{provider.headline}</Text>
      <Text style={styles.description}>
        {translation.data ?? provider.description}
      </Text>
      {contact?.email ? (
        <DetailRow label={t("email")} value={contact.email} />
      ) : null}
      {contact?.phoneNumber ? (
        <DetailRow label={t("phone")} value={contact.phoneNumber} />
      ) : null}
      {contact?.website ? (
        <DetailRow label={t("website")} value={contact.website} />
      ) : null}
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { padding: 16, gap: 8, backgroundColor: colors.background },
    titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    title: { flex: 1, fontSize: 26, fontWeight: "800", color: colors.text },
    description: { color: colors.textMuted, marginBottom: 8, lineHeight: 22 },
    row: {
      flexDirection: "row",
      gap: 8,
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    typeLabel: { fontWeight: "700", color: colors.primaryDark },
    finished: { fontWeight: "700", color: colors.danger },
    label: { width: 90, fontWeight: "700", color: colors.text },
    value: { flex: 1, color: colors.textMuted },
    sectionTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
      marginTop: 16,
    },
    providerName: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.primaryDark,
    },
    headline: { fontWeight: "700", color: colors.primaryDark },
    notFound: { textAlign: "center", color: colors.textMuted, marginTop: 24 },
  });
