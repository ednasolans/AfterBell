import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FormSubmit } from "@/components/FormSubmit";
import { MultiSelect } from "@/components/MultiSelect";
import { TextField } from "@/components/TextField";
import { confirmAction } from "@/lib/confirm";
import { formatPrice, type PricePeriod } from "@/lib/price";
import { hasErrors } from "@/lib/validation";

import { formatNameList } from "../enrolmentRules";
import { toEnrolmentErrorMessage } from "../enrolmentErrors";
import { useEnrolmentRequestForm } from "../hooks/useEnrolmentRequestForm";
import {
  type EnrolmentProfile,
  type EnrolmentRequestForm as Form,
} from "../types";

type EnrolmentRequestFormProps = {
  // Only the profiles that can still ask for this activity
  profiles: EnrolmentProfile[];
  // Shown in the confirmation before sending
  activityTitle: string;
  price: number;
  pricePeriod: PricePeriod;
  onSubmit: (form: Form) => Promise<unknown>;
  isSending: boolean;
  sendError: Error | null;
  onSent: () => void;
};

export function EnrolmentRequestForm({
  profiles,
  activityTitle,
  price,
  pricePeriod,
  onSubmit,
  isSending,
  sendError,
  onSent,
}: Readonly<EnrolmentRequestFormProps>) {
  const { t } = useTranslation();
  // "Send the request of Anna and Pau for Swimming?", and the price when
  // the activity is not free: it is paid after the provider accepts
  function confirmSend(form: Form): Promise<boolean> {
    const names = profiles
      .filter((profile) => form.profileIds.includes(profile.id))
      .map((profile) => profile.firstName);
    const question = t("sendTheRequestOfNamesForTitle", {
      names: formatNameList(names),
      title: activityTitle,
    });
    const payment =
      price > 0
        ? t("youWillPayPriceOnceTheProviderAccepts", {
            price: formatPrice(price, pricePeriod),
          })
        : null;
    return confirmAction({
      title: t("sendRequest"),
      message: payment ? `${question}\n\n${payment}` : question,
      confirmLabel: t("send"),
      cancelLabel: t("cancel"),
    });
  }

  const { form, updateField, errors, submit } = useEnrolmentRequestForm({
    onSubmit,
    confirm: confirmSend,
  });

  async function handleSend() {
    if (await submit()) {
      onSent();
    }
  }

  return (
    <View>
      <MultiSelect
        label={t("whoWouldAttend")}
        placeholder={t("chooseFamilyProfiles")}
        options={profiles.map((profile) => ({
          value: profile.id,
          label: profile.firstName,
        }))}
        values={form.profileIds}
        onChange={(profileIds) => updateField("profileIds", profileIds)}
        error={errors.profileIds}
      />
      <TextField
        label={t("messageOptional")}
        value={form.message}
        onChangeText={(message) => updateField("message", message)}
        error={errors.message}
        multiline
      />
      <FormSubmit
        label={t("sendRequest")}
        onPress={handleSend}
        isSaving={isSending}
        hasFieldErrors={hasErrors(errors)}
        saveError={toEnrolmentErrorMessage(sendError, t("enrolmentSendFailed"))}
      />
    </View>
  );
}
