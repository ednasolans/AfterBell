import { EVENT_TYPE_LABEL_KEYS, EVENT_TYPES } from "@/lib/eventTypes";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { type ReactNode } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { FormSubmit } from "@/components/FormSubmit";
import { MultiSelect } from "@/components/MultiSelect";
import { PhotosEditor } from "@/components/PhotosEditor";
import { NumberField } from "@/components/NumberField";
import { Select, type SelectOption } from "@/components/Select";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { TextField } from "@/components/TextField";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { useCategories } from "@/lib/useCategories";
import { AGE_RANGES, formatAgeRangeLabel, type AgeRange } from "@/lib/ages";
import {
  PRICE_PERIODS,
  PRICE_PERIOD_LABEL_KEYS,
  parsePrice,
  type PricePeriod,
} from "@/lib/price";
import { parseInteger } from "@/lib/numbers";
import { ACTIVITY_PHOTOS_BUCKET } from "@/lib/activityPhoto";
import { hasErrors } from "@/lib/validation";

import { useActivityForm } from "../hooks/useActivityForm";
import { toSaveErrorMessage } from "../saveErrors";

import {
  ACTIVITY_TYPE_LABEL_KEYS,
  MAX_ACTIVITY_PHOTOS,
  SELECTABLE_ACTIVITY_TYPES,
  type ActivityForm as ActivityFormValues,
  type ActivityType,
} from "../types";

import { ActivityLanguages } from "./ActivityLanguages";
import { AddressSelect } from "./AddressSelect";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type ActivityFormProps = {
  // Starting values: empty to create, the saved activity to edit
  initialForm?: ActivityFormValues;
  isPublished?: boolean;
  submitLabel: string;
  // Saves the activity (e.g. mutateAsync of a mutation); it must throw if saving fails
  onSubmit: (form: ActivityFormValues) => Promise<unknown>;
  isSaving: boolean;
  // Why the last save failed, or null
  saveError: Error | null;
  onSaved?: () => void;
  // Shown above the form. A function also learns whether there are unsaved changes.
  header?: ReactNode | ((state: { hasUnsavedChanges: boolean }) => ReactNode);
};

export function ActivityForm({
  initialForm,
  isPublished,
  submitLabel,
  onSubmit,
  isSaving,
  saveError,
  onSaved,
  header,
}: Readonly<ActivityFormProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const ageOptions: SelectOption<AgeRange>[] = AGE_RANGES.map((age) => ({
    value: age,
    label: formatAgeRangeLabel(age),
  }));
  const pricePeriodOptions: SelectOption<PricePeriod>[] = PRICE_PERIODS.map(
    (period) => ({ value: period, label: t(PRICE_PERIOD_LABEL_KEYS[period]) }),
  );
  const activityTypeOptions: SelectOption<ActivityType>[] =
    SELECTABLE_ACTIVITY_TYPES.map((type) => ({
      value: type,
      label: t(ACTIVITY_TYPE_LABEL_KEYS[type]),
    }));
  const { options: categoryOptions } = useCategoryLabels();
  const categories = useCategories();
  const { form, updateField, addLanguage, errors, submit, hasUnsavedChanges } =
    useActivityForm({ initialForm, isPublished, onSubmit });
  const eventTitleKey = initialForm
    ? "activityFormEditEvent"
    : "activityFormCreateEvent";
  const activityTitleKey = initialForm
    ? "activityFormEditActivity"
    : "activityFormCreateActivity";

  async function handleSave() {
    const saved = await submit();
    if (saved) {
      onSaved?.();
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {typeof header === "function" ? header({ hasUnsavedChanges }) : header}
      <Text style={styles.eyebrow}>{t("activitySetup")}</Text>
      <Text style={styles.title} accessibilityRole="header">
        {t(form.type === "event" ? eventTitleKey : activityTitleKey)}
      </Text>
      <Text style={styles.subtitle}>
        {t("shareTheDetailsFamiliesNeedToFind")}
      </Text>

      <Select
        label={t("activityType")}
        placeholder={t("chooseAType")}
        options={activityTypeOptions}
        value={form.type}
        onChange={(value) => updateField("type", value)}
        error={errors.type}
      />

      {form.type === "event" ? (
        <Select
          label={t("eventType")}
          placeholder={t("chooseAnEventType")}
          options={EVENT_TYPES.map((value) => ({
            value,
            label: t(EVENT_TYPE_LABEL_KEYS[value]),
          }))}
          value={form.eventType}
          onChange={(value) => updateField("eventType", value)}
          error={errors.eventType}
        />
      ) : null}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.primaryDark}
          />
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t("details")}
        </Text>
      </View>

      <TextField
        label={t("title")}
        value={form.title}
        onChangeText={(text) => updateField("title", text)}
        error={errors.title}
      />
      <TextField
        label={t("description")}
        value={form.description}
        onChangeText={(text) => updateField("description", text)}
        error={errors.description}
        multiline
      />
      <PhotosEditor
        photos={form.photos}
        onChange={(photos) => updateField("photos", photos)}
        title={t("activityPhoto")}
        help={t("activityPhotoHelp")}
        max={MAX_ACTIVITY_PHOTOS}
        bucket={ACTIVITY_PHOTOS_BUCKET}
      />

      <Select
        label={t("category")}
        placeholder={t("chooseACategory")}
        options={categoryOptions(categories.data)}
        value={form.category}
        onChange={(value) => updateField("category", value)}
        error={errors.category}
      />
      <View style={styles.tutoring}>
        <Text style={styles.tutoringLabel}>{t("privateTutoring")}</Text>
        <Switch
          accessibilityLabel={t("privateTutoring")}
          value={form.isTutor}
          onValueChange={(value) => updateField("isTutor", value)}
        />
      </View>
      {form.category === "language" ? (
        <ActivityLanguages
          pairs={form.languages}
          onAdd={addLanguage}
          onChange={(pairs) => updateField("languages", pairs)}
          error={errors.languages}
        />
      ) : null}
      <MultiSelect
        label={t("ageRanges")}
        placeholder={t("chooseAgeRanges")}
        options={ageOptions}
        values={form.targetAgeRanges}
        onChange={(value) => updateField("targetAgeRanges", value)}
        error={errors.targetAgeRanges}
      />

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name="location-outline"
            size={20}
            color={colors.primaryDark}
          />
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t("place")}
        </Text>
      </View>

      <AddressSelect
        value={form.addressId}
        onChange={(addressId) => updateField("addressId", addressId)}
        error={errors.addressId}
      />

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name="calendar-outline"
            size={20}
            color={colors.primaryDark}
          />
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t(
            form.type === "whole_year"
              ? "weeklyScheduleRequired"
              : "weeklyScheduleOptional",
          )}
        </Text>
      </View>

      {form.type !== "whole_year" ? (
        <>
          <DateField
            label={t("startDate")}
            placeholder={t("chooseADate")}
            value={form.startDate}
            onChange={(value) => updateField("startDate", value)}
            error={errors.startDate}
          />
          <DateField
            label={t("endDate")}
            placeholder={t("chooseADate")}
            value={form.endDate}
            onChange={(value) => updateField("endDate", value)}
            minimumDate={form.startDate}
            error={errors.endDate}
          />
        </>
      ) : null}

      <ScheduleEditor
        key={form.type}
        schedule={form.schedule}
        onChange={(schedule) => updateField("schedule", schedule)}
        error={errors.schedule}
      />

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name="pricetag-outline"
            size={20}
            color={colors.primaryDark}
          />
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t("price")}
        </Text>
      </View>

      <NumberField
        label={t("priceInEuros")}
        value={form.price}
        onChange={(value) => updateField("price", value)}
        parse={parsePrice}
        error={errors.price}
      />
      <Select
        label={t("pricePeriod")}
        placeholder={t("chooseAPeriod")}
        options={pricePeriodOptions}
        value={form.pricePeriod}
        onChange={(value) => updateField("pricePeriod", value)}
        error={errors.pricePeriod}
      />
      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.switchLabel}>{t("noLimitOfParticipants")}</Text>
          <Text style={styles.switchHint}>
            {t("onlyIfAnyNumberOfPeopleCan")}
          </Text>
        </View>
        <Switch
          accessibilityLabel={t("noLimitOfParticipants")}
          value={form.unlimitedParticipants}
          onValueChange={(value) => updateField("unlimitedParticipants", value)}
          trackColor={{ true: colors.primary, false: colors.border }}
        />
      </View>
      {form.unlimitedParticipants ? null : (
        <NumberField
          label={t("maximumParticipants")}
          value={form.maxParticipants}
          onChange={(value) => updateField("maxParticipants", value)}
          parse={parseInteger}
          error={errors.maxParticipants}
        />
      )}

      <FormSubmit
        label={submitLabel}
        onPress={handleSave}
        isSaving={isSaving}
        hasFieldErrors={hasErrors(errors)}
        saveError={toSaveErrorMessage(saveError)}
      />
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 12,
    },
    switchText: { flex: 1, gap: 2 },
    switchLabel: { color: colors.text, fontWeight: "700" },
    switchHint: { color: colors.textMuted, fontSize: 12 },
    container: {
      padding: 20,
      paddingBottom: 8,
      backgroundColor: colors.background,
    },
    eyebrow: {
      color: colors.primaryDark,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
    },
    title: {
      color: colors.text,
      fontSize: 28,
      fontWeight: "800",
      marginTop: 4,
    },
    subtitle: {
      color: colors.textMuted,
      lineHeight: 21,
      marginTop: 6,
      marginBottom: 20,
    },
    tutoring: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
    },
    tutoringLabel: { fontWeight: "600", color: colors.text },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      marginTop: 8,
      marginBottom: 13,
    },
    sectionIcon: {
      width: 34,
      height: 34,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
    },
    sectionTitle: { color: colors.text, fontSize: 19, fontWeight: "800" },
  });
