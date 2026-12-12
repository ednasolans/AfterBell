import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text } from "react-native";

import { AddressesEditor } from "@/components/AddressesEditor";
import { FormSubmit } from "@/components/FormSubmit";
import { TextField } from "@/components/TextField";
import { useTechnicalSheetForm } from "../hooks/useTechnicalSheetForm";
import { Select, SelectOption } from "@/components/Select";
import {
  PROVIDER_TYPES,
  PROVIDER_TYPE_LABEL_KEYS,
  FACILITIES,
  FACILITY_LABEL_KEYS,
  type Facility,
} from "../types";
import { MultiSelect } from "@/components/MultiSelect";
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
} from "@/lib/activityCategories";
import { hasErrors } from "@/lib/validation";

type TechnicalSheetFormProps = {
  onSaved?: () => void;
};

export function TechnicalSheetForm({
  onSaved,
}: Readonly<TechnicalSheetFormProps>) {
  const { t } = useTranslation();
  const { label: categoryLabel } = useCategoryLabels();
  const activityCategoryOptions: SelectOption<ActivityCategory>[] =
    ACTIVITY_CATEGORIES.map((category) => ({
      value: category,
      label: categoryLabel(category),
    }));
  const providerTypeOptions = PROVIDER_TYPES.map((type) => ({
    value: type,
    label: t(PROVIDER_TYPE_LABEL_KEYS[type]),
  }));
  const facilityOptions: SelectOption<Facility>[] = FACILITIES.map(
    (facility) => ({
      value: facility,
      label: t(FACILITY_LABEL_KEYS[facility]),
    }),
  );
  const { form, updateField, errors, isSaving, saveError, submit } =
    useTechnicalSheetForm();

  async function handleSave() {
    const saved = await submit();
    if (saved) {
      onSaved?.();
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("basicInformation")}
      </Text>

      <TextField
        label={t("name")}
        value={form.name}
        onChangeText={(text) => updateField("name", text)}
        error={errors.name}
      />

      <Select
        label={t("providerType")}
        placeholder={t("selectProviderType")}
        options={providerTypeOptions}
        value={form.providerType}
        onChange={(type) => updateField("providerType", type)}
        error={errors.providerType}
      />

      <TextField
        label={t("description")}
        placeholder={t("whatMakesYourCentreSpecialOptional")}
        value={form.description}
        multiline
        onChangeText={(text) => updateField("description", text)}
        error={errors.description}
      />

      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("addresses")}
      </Text>

      <AddressesEditor
        addresses={form.addresses}
        onChange={(addresses) => updateField("addresses", addresses)}
        errors={errors.addresses}
      />

      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("contact")}
      </Text>

      <TextField
        label={t("phoneNumber")}
        value={form.phoneNumber}
        keyboardType="phone-pad"
        onChangeText={(text) => updateField("phoneNumber", text)}
        error={errors.phoneNumber}
      />
      <TextField
        label={t("email")}
        value={form.email}
        keyboardType="email-address"
        autoCapitalize="none"
        onChangeText={(text) => updateField("email", text)}
        error={errors.email}
      />
      <TextField
        label={t("website")}
        value={form.website}
        keyboardType="url"
        autoCapitalize="none"
        onChangeText={(text) => updateField("website", text)}
        error={errors.website}
      />
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("activity")}
      </Text>

      <MultiSelect
        label={t("activity")}
        placeholder={t("selectActivity")}
        options={activityCategoryOptions}
        values={form.activityTypes}
        onChange={(types) => updateField("activityTypes", types)}
        error={errors.activityTypes}
      />

      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("facilities")}
      </Text>

      <MultiSelect
        label={t("facilities")}
        values={form.facilities}
        options={facilityOptions}
        onChange={(values) => updateField("facilities", values)}
        placeholder={t("chooseTheFacilitiesYouOffer")}
      />

      <FormSubmit
        label={t("save")}
        onPress={handleSave}
        isSaving={isSaving}
        hasFieldErrors={hasErrors(errors)}
        saveError={saveError}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
});
