import { useProviderTranslation } from "../hooks/useProviderTranslation";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { formatTimeSlot } from "@/lib/schedule";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { type ComponentProps, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { RatingSummary } from "@/components/RatingSummary";
import { isFinished } from "@/lib/activity";
import { ACTIVITY_TYPE_LABEL_KEYS } from "@/lib/activityTypes";
import { activityPhoto } from "@/lib/activityPhoto";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { cardStyle } from "@/theme/card";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  formatActivityPrice,
  formatAgeRanges,
  formatDateRange,
} from "@/lib/activityFormat";
import { useCatalogActivity } from "../hooks/useCatalogActivity";
import { type CatalogActivityDetail as Detail } from "../types";
import { FavouriteButton } from "./FavouriteButton";

type IconName = ComponentProps<typeof Ionicons>["name"];

type DetailRowProps = { icon: IconName; label: string; value: string };

// One fact of the activity: an icon, a small label and its value
function DetailRow({ icon, label, value }: Readonly<DetailRowProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={18} color={colors.primaryDark} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <ActivityHero
        activity={activity}
        accessory={
          <FavouriteButton
            activityId={activity.id}
            activityTitle={activity.title}
            isFavourite={isFavourite}
          />
        }
      />
      <View style={styles.body}>
        <Text style={styles.title}>{activity.title}</Text>
        <RatingSummary variant="full" rating={ratingOf(ratings, id)} />
        <ActivityTags activity={activity} />
        <Text style={styles.price}>
          {formatActivityPrice(activity.price, activity.pricePeriod)}
        </Text>
        {activity.description ? (
          <Text style={styles.description}>{activity.description}</Text>
        ) : null}

        <ActivityFacts detail={query.data} />
        <ProviderSection provider={query.data.provider} />

        {renderFooter?.(query.data)}
      </View>
    </ScrollView>
  );
}

type ActivityHeroProps = {
  activity: Detail["activity"];
  // A button drawn over the photo: the favourite heart
  accessory: ReactNode;
};

// The photo of the activity at the top (or the image of its category), with
// the category over it
function ActivityHero({ activity, accessory }: Readonly<ActivityHeroProps>) {
  const styles = useThemedStyles(createStyles);
  const { label: categoryLabel } = useCategoryLabels();
  return (
    <View style={styles.hero}>
      <Image
        testID="activity-photo"
        source={activityPhoto(activity)}
        style={styles.heroImage}
        contentFit="cover"
        transition={180}
        accessibilityIgnoresInvertColors
      />
      <View style={styles.categoryBadge}>
        <Text style={styles.categoryText}>
          {categoryLabel(activity.category)}
        </Text>
      </View>
      <View style={styles.accessory}>{accessory}</View>
    </View>
  );
}

// Event, temporary activity, private tutoring and finished, as small tags
function ActivityTags({
  activity,
}: Readonly<{ activity: Detail["activity"] }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const tags: string[] = [];
  if (activity.type === "event") {
    tags.push(t(ACTIVITY_TYPE_LABEL_KEYS.event));
  }
  if (activity.type === "temporary") {
    tags.push(t("temporaryActivity"));
  }
  if (activity.isTutor) {
    tags.push(t("privateTutoring"));
  }
  const finished = isFinished(activity);
  if (tags.length === 0 && !finished) {
    return null;
  }
  return (
    <View style={styles.tags}>
      {tags.map((tag) => (
        <Text key={tag} style={[styles.tag, styles.typeTag]}>
          {tag}
        </Text>
      ))}
      {finished ? (
        <Text style={[styles.tag, styles.finishedTag]}>
          {t("thisActivityHasFinished")}
        </Text>
      ) : null}
    </View>
  );
}

// Dates, ages, schedule, languages, address and places, in one card
function ActivityFacts({ detail }: Readonly<{ detail: Detail }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { activity, address, enrolledCount } = detail;
  const dates = formatDateRange(activity.startDate, activity.endDate);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("details")}</Text>
      {dates ? (
        <DetailRow icon="calendar-outline" label={t("dates")} value={dates} />
      ) : null}
      <DetailRow
        icon="people-outline"
        label={t("ages")}
        value={formatAgeRanges(activity.targetAgeRanges)}
      />
      {activity.schedule.length > 0 ? (
        <DetailRow
          icon="time-outline"
          label={t("schedule")}
          value={activity.schedule
            .map((slot) => formatTimeSlot(slot))
            .join(", ")}
        />
      ) : null}
      {activity.category === "language" && activity.languages.length > 0 ? (
        <DetailRow
          icon="language-outline"
          label={t("languages")}
          value={activity.languages
            .map(({ language, level }) => `${language} (${level})`)
            .join(", ")}
        />
      ) : null}
      {address ? (
        <DetailRow
          icon="location-outline"
          label={t("address")}
          value={address}
        />
      ) : null}
      {enrolledCount === null ? null : (
        <EnrolmentRows
          enrolledCount={enrolledCount}
          maxParticipants={activity.maxParticipants}
        />
      )}
    </View>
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
        icon="person-add-outline"
        label={t("enrolled")}
        value={t("countNoLimit", { count: enrolledCount })}
      />
    );
  }
  return (
    <>
      <DetailRow
        icon="person-add-outline"
        label={t("enrolled")}
        value={t("countOfTotal", {
          count: enrolledCount,
          total: maxParticipants,
        })}
      />
      <DetailRow
        icon="ticket-outline"
        label={t("placesLeft")}
        value={String(Math.max(0, maxParticipants - enrolledCount))}
      />
    </>
  );
}

// The approved profile of the provider and its contact details, in one card
function ProviderSection({
  provider,
}: Readonly<{ provider: Detail["provider"] }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { contact } = provider;
  const translation = useProviderTranslation(provider);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("provider")}</Text>
      {contact ? <Text style={styles.providerName}>{contact.name}</Text> : null}
      <Text style={styles.headline}>{provider.headline}</Text>
      <Text style={styles.description}>
        {translation.data ?? provider.description}
      </Text>
      {contact?.email ? (
        <DetailRow
          icon="mail-outline"
          label={t("email")}
          value={contact.email}
        />
      ) : null}
      {contact?.phoneNumber ? (
        <DetailRow
          icon="call-outline"
          label={t("phone")}
          value={contact.phoneNumber}
        />
      ) : null}
      {contact?.website ? (
        <DetailRow
          icon="globe-outline"
          label={t("website")}
          value={contact.website}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    container: { paddingBottom: 32 },
    hero: { height: 220, position: "relative" },
    heroImage: { width: "100%", height: "100%" },
    categoryBadge: {
      position: "absolute",
      left: 16,
      bottom: 36,
      backgroundColor: colors.white,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
    },
    categoryText: {
      color: colors.primaryDark,
      fontSize: 12,
      fontWeight: "800",
    },
    accessory: { position: "absolute", right: 16, top: 16 },
    // Rounded sheet over the bottom of the photo
    body: {
      marginTop: -24,
      padding: 16,
      paddingTop: 20,
      gap: 10,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.background,
    },
    title: { fontSize: 26, fontWeight: "800", color: colors.text },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    tag: {
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
      fontSize: 12,
      fontWeight: "700",
      overflow: "hidden",
    },
    typeTag: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    finishedTag: { backgroundColor: colors.dangerSoft, color: colors.danger },
    price: { fontSize: 20, fontWeight: "800", color: colors.primaryDark },
    description: { color: colors.textMuted, lineHeight: 22 },
    card: { ...cardStyle(colors), gap: 12, marginTop: 6 },
    cardTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
    },
    rowText: { flex: 1, gap: 2 },
    label: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
    value: { fontSize: 15, color: colors.text },
    providerName: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.primaryDark,
    },
    headline: { fontWeight: "700", color: colors.text },
    notFound: { textAlign: "center", color: colors.textMuted, marginTop: 24 },
  });
