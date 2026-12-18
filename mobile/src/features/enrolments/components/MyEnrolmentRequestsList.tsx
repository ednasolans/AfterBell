import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ActivityThumbnail } from "@/components/ActivityThumbnail";
import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { formatDate, formatDateRange } from "@/lib/dates";
import { formatPrice } from "@/lib/price";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { toPaymentErrorMessage } from "@/features/payments/paymentErrors";

import {
  getEnrolmentState,
  isActiveStatus,
  isEnrolment,
} from "../enrolmentRules";
import { toEnrolmentErrorMessage } from "../enrolmentErrors";
import { useCancelEnrolmentRequest } from "../hooks/useCancelEnrolmentRequest";
import { useMyEnrolmentRequests } from "../hooks/useMyEnrolmentRequests";
import { usePayEnrolment } from "../hooks/usePayEnrolment";
import { type EnrolmentRequest } from "../types";
import { EnrolmentPayment } from "./EnrolmentPayment";
import {
  ENROLMENT_STATE_LOOKS,
  EnrolmentStateBadge,
} from "./EnrolmentStateBadge";
import { EnrolmentStatusBadge } from "./EnrolmentStatusBadge";

// The requests that are still waiting or were not accepted, or the accepted
// ones (the enrolments). Both tabs of the profile share the same query.
export type MyRequestsSection = "requests" | "enrolments";

type MyEnrolmentRequestsListProps = {
  section: MyRequestsSection;
  renderChatAction?: (requestId: string) => ReactNode;
  onExplore: () => void;
  // Opens the review of an activity the family was accepted in
  onReview: (activityId: string) => void;
};

const SECTION_TEXT_KEYS = {
  requests: { empty: "noSentRequests", error: "yourRequestsCouldNotBeLoaded" },
  enrolments: {
    empty: "noEnrolmentsYet",
    error: "yourEnrolmentsCouldNotBeLoaded",
  },
} as const;

// The dates and the price of an enrolment
function EnrolmentFacts({ request }: Readonly<{ request: EnrolmentRequest }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const dates =
    formatDateRange(request.activityStartDate, request.activityEndDate) ??
    t("allYearRound");
  return (
    <>
      <Text style={styles.text}>{dates}</Text>
      {request.activityPrice > 0 ? (
        <Text style={styles.text}>
          {formatPrice(request.activityPrice, request.activityPricePeriod)}
        </Text>
      ) : null}
    </>
  );
}

export function MyEnrolmentRequestsList({
  section,
  renderChatAction,
  onExplore,
  onReview,
}: Readonly<MyEnrolmentRequestsListProps>) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const requests = useMyEnrolmentRequests();
  const cancel = useCancelEnrolmentRequest();
  const { pay, confirmationOf } = usePayEnrolment(requests.data);
  const { refetch } = requests;
  const showEnrolments = section === "enrolments";
  const texts = SECTION_TEXT_KEYS[section];

  // The provider may have answered while the family was on another screen.
  // The first focus is skipped: the query has just loaded.
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      void refetch();
    }, [refetch]),
  );

  function confirmCancel(request: EnrolmentRequest) {
    Alert.alert(
      t("cancelRequest"),
      t("confirmCancelEnrolmentRequest", {
        name: request.familyProfileName,
        title: request.activityTitle,
      }),
      [
        { text: t("keepIt"), style: "cancel" },
        {
          text: t("cancelRequest"),
          style: "destructive",
          onPress: () => cancel.mutate(request.id),
        },
      ],
    );
  }

  if (requests.isPending) {
    return <LoadingView />;
  }
  if (requests.isError) {
    return <ErrorView message={t(texts.error)} onRetry={() => refetch()} />;
  }

  const cancelError = toEnrolmentErrorMessage(
    cancel.error,
    t("enrolmentCancellationFailed"),
  );
  const payError = toPaymentErrorMessage(pay.error);
  const items = requests.data.filter(
    (request) => isEnrolment(request) === showEnrolments,
  );

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.container}
      data={items}
      keyExtractor={(request) => request.id}
      refreshing={requests.isRefetching}
      onRefresh={() => refetch()}
      ListHeaderComponent={
        cancelError ? (
          <Text style={styles.error}>{cancelError}</Text>
        ) : undefined
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={[styles.text, styles.centred]}>{t(texts.empty)}</Text>
          <Pressable accessibilityRole="button" onPress={onExplore}>
            <Text style={styles.link}>{t("exploreActivities")}</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item }) => {
        const state = showEnrolments ? getEnrolmentState(item) : null;
        return (
          <View
            style={[
              styles.card,
              state && {
                borderLeftWidth: 6,
                borderLeftColor: colors[ENROLMENT_STATE_LOOKS[state].color],
              },
            ]}
          >
            <View style={styles.summaryRow}>
              <ActivityThumbnail
                category={item.activityCategory}
                photoPath={item.activityPhotoPath}
                greyed={!item.activityAvailable}
              />
              <View style={styles.summary}>
                <View style={styles.row}>
                  <Text style={styles.title}>{item.activityTitle}</Text>
                  {state ? (
                    <EnrolmentStateBadge state={state} />
                  ) : (
                    <EnrolmentStatusBadge status={item.status} />
                  )}
                </View>
                {item.activityAvailable ? null : (
                  <Text style={styles.unavailable}>
                    {t("noLongerAvailable")}
                  </Text>
                )}
                <Text style={styles.text}>
                  {t("forName", { name: item.familyProfileName })}
                </Text>
                {showEnrolments ? <EnrolmentFacts request={item} /> : null}
                <Text style={styles.text}>
                  {t("sentOnDate", {
                    date: formatDate(item.createdAt.slice(0, 10)),
                  })}
                </Text>
              </View>
            </View>
            {item.message ? (
              <Text style={styles.message}>{item.message}</Text>
            ) : null}
            <EnrolmentPayment
              request={item}
              confirmation={confirmationOf(item.id)}
              disabled={pay.isPending}
              error={pay.variables === item.id ? payError : null}
              onPay={() => pay.mutate(item.id)}
            />
            {isActiveStatus(item.status) ? renderChatAction?.(item.id) : null}
            {item.status === "accepted" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("reviewActivityTitle", {
                  title: item.activityTitle,
                })}
                onPress={() => onReview(item.activityId)}
                hitSlop={8}
              >
                <Text style={styles.review}>{t("reviewActivity")}</Text>
              </Pressable>
            ) : null}
            {isActiveStatus(item.status) && !item.paidAt ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("cancelEnrolmentRequestForActivity", {
                  name: item.familyProfileName,
                  title: item.activityTitle,
                })}
                accessibilityState={{ disabled: cancel.isPending }}
                disabled={cancel.isPending}
                onPress={() => confirmCancel(item)}
                hitSlop={8}
              >
                <Text style={styles.cancel}>{t("cancelRequest")}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      }}
    />
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: { backgroundColor: colors.background },
    container: { padding: 16, gap: 12 },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 14,
      gap: 6,
    },
    // The thumbnail on the left and the main details next to it (#259)
    summaryRow: { flexDirection: "row", gap: 12 },
    summary: { flex: 1, gap: 4 },
    row: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
    title: { flex: 1, fontSize: 16, fontWeight: "800", color: colors.text },
    text: { color: colors.textMuted },
    centred: { textAlign: "center" },
    message: { color: colors.text, fontStyle: "italic" },
    unavailable: { color: colors.danger, fontWeight: "700" },
    review: { color: colors.primaryDark, fontWeight: "700", marginTop: 4 },
    cancel: { color: colors.danger, fontWeight: "700", marginTop: 4 },
    error: { color: colors.danger, textAlign: "center", marginBottom: 8 },
    empty: { alignItems: "center", gap: 8, marginTop: 24 },
    link: { color: colors.primaryDark, fontWeight: "700" },
  });
