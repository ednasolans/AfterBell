import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PAYMENTS_SUPPORTED } from "@/features/payments/paymentSheet";
import { formatPrice } from "@/lib/price";
import { colors } from "@/theme/colors";

import { getPaymentState } from "../enrolmentRules";
import { type ConfirmationState } from "../hooks/usePayEnrolment";
import { type EnrolmentRequest } from "../types";
import { PaidBadge } from "./PaidBadge";

type EnrolmentPaymentProps = {
  request: EnrolmentRequest;
  confirmation: ConfirmationState | null;
  // Another payment is being started
  disabled: boolean;
  // Only when the payment of this request failed
  error: string | null;
  onPay: () => void;
};

// The payment part of a request card: paid, free, or the Pay button
export function EnrolmentPayment({
  request,
  confirmation,
  disabled,
  error,
  onPay,
}: Readonly<EnrolmentPaymentProps>) {
  const { t } = useTranslation();
  const state = getPaymentState(request);

  if (state === "paid" && request.paidAt) {
    return <PaidBadge paidAt={request.paidAt} />;
  }
  if (state === "free") {
    return <Text style={styles.free}>{t("free")}</Text>;
  }
  if (state === "none") {
    return null;
  }

  if (confirmation === "confirming") {
    return (
      <View style={styles.row}>
        <ActivityIndicator color={colors.primaryDark} />
        <Text style={styles.text}>{t("paymentReceivedConfirming")}</Text>
      </View>
    );
  }
  if (confirmation === "slow") {
    return <Text style={styles.text}>{t("yourPaymentIsBeingConfirmed")}</Text>;
  }
  if (!PAYMENTS_SUPPORTED) {
    return (
      <Text style={styles.text}>{t("paymentIsOnlyAvailableInTheApp")}</Text>
    );
  }

  const price = formatPrice(request.activityPrice, request.activityPricePeriod);
  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("payPriceForNameAndActivity", {
          price,
          name: request.familyProfileName,
          title: request.activityTitle,
        })}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPay}
        style={[styles.button, disabled && styles.disabled]}
      >
        <Text style={styles.buttonText}>{t("payPrice", { price })}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 6, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  text: { color: colors.textMuted, marginTop: 4 },
  free: { color: colors.textMuted, fontWeight: "700", marginTop: 4 },
  button: {
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  disabled: { opacity: 0.5 },
  buttonText: { color: colors.white, fontWeight: "800" },
  error: { color: colors.danger },
});
