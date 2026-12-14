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

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { formatDate } from "@/lib/dates";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { toPaymentErrorMessage } from "@/features/payments/paymentErrors";

import { isActiveStatus } from "../enrolmentRules";
import { toEnrolmentErrorMessage } from "../enrolmentErrors";
import { useCancelEnrolmentRequest } from "../hooks/useCancelEnrolmentRequest";
import { useMyEnrolmentRequests } from "../hooks/useMyEnrolmentRequests";
import { usePayEnrolment } from "../hooks/usePayEnrolment";
import { type EnrolmentRequest } from "../types";
import { EnrolmentPayment } from "./EnrolmentPayment";
import { EnrolmentStatusBadge } from "./EnrolmentStatusBadge";

type MyEnrolmentRequestsListProps = {
  renderChatAction?: (requestId: string) => ReactNode;
  onExplore: () => void;
  // Opens the review of an activity the family was accepted in
  onReview: (activityId: string) => void;
};

export function MyEnrolmentRequestsList({
  renderChatAction,
  onExplore,
  onReview,
}: Readonly<MyEnrolmentRequestsListProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const requests = useMyEnrolmentRequests();
  const cancel = useCancelEnrolmentRequest();
  const { pay, confirmationOf } = usePayEnrolment(requests.data);
  const { refetch } = requests;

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
    return (
      <ErrorView
        message={t("yourRequestsCouldNotBeLoaded")}
        onRetry={() => refetch()}
      />
    );
  }

  const cancelError = toEnrolmentErrorMessage(
    cancel.error,
    t("enrolmentCancellationFailed"),
  );
  const payError = toPaymentErrorMessage(pay.error);

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.container}
      data={requests.data}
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
          <Text style={styles.text}>{t("noSentRequests")}</Text>
          <Pressable accessibilityRole="button" onPress={onExplore}>
            <Text style={styles.link}>{t("exploreActivities")}</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.title}>{item.activityTitle}</Text>
            <EnrolmentStatusBadge status={item.status} />
          </View>
          {item.activityAvailable ? null : (
            <Text style={styles.unavailable}>{t("noLongerAvailable")}</Text>
          )}
          <Text style={styles.text}>
            {t("forName", { name: item.familyProfileName })}
          </Text>
          <Text style={styles.text}>
            {t("sentOnDate", { date: formatDate(item.createdAt.slice(0, 10)) })}
          </Text>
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
      )}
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
    row: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
    title: { flex: 1, fontSize: 16, fontWeight: "800", color: colors.text },
    text: { color: colors.textMuted },
    message: { color: colors.text, fontStyle: "italic" },
    unavailable: { color: colors.danger, fontWeight: "700" },
    review: { color: colors.primaryDark, fontWeight: "700", marginTop: 4 },
    cancel: { color: colors.danger, fontWeight: "700", marginTop: 4 },
    error: { color: colors.danger, textAlign: "center", marginBottom: 8 },
    empty: { alignItems: "center", gap: 8, marginTop: 24 },
    link: { color: colors.primaryDark, fontWeight: "700" },
  });
