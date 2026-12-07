import { EVENT_TYPE_OPTIONS } from "@/lib/eventTypes";
import { Ionicons } from "@expo/vector-icons";
import { type ReactNode } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { FormSubmit } from "@/components/FormSubmit";
import { MultiSelect } from "@/components/MultiSelect";
import { NumberField } from "@/components/NumberField";
import { Select, type SelectOption } from "@/components/Select";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { TextField } from "@/components/TextField";
import { categoryOptions } from "@/lib/activityCategories";
import { useCategories } from "@/lib/useCategories";
import { AGE_RANGES, AGE_RANGE_LABELS, type AgeRange } from "@/lib/ages";
import {
  PRICE_PERIODS,
  PRICE_PERIOD_LABELS,
  parsePrice,
  type PricePeriod,
} from "@/lib/price";
import { parseInteger } from "@/lib/numbers";
import { hasErrors } from "@/lib/validation";

import { useActivityForm } from "../hooks/useActivityForm";
import { toSaveErrorMessage } from "../saveErrors";

import {
  ACTIVITY_TYPE_LABELS,
  SELECTABLE_ACTIVITY_TYPES,
  type ActivityForm as ActivityFormValues,
  type ActivityType,
} from "../types";

import { ActivityLanguages } from "./ActivityLanguages";
import { AddressSelect } from "./AddressSelect";
import { colors } from "@/theme/colors";

const AGE_OPTIONS: SelectOption<AgeRange>[] = AGE_RANGES.map((age) => ({
  value: age,
  label: AGE_RANGE_LABELS[age],
}));

const PRICE_PERIOD_OPTIONS: SelectOption<PricePeriod>[] = PRICE_PERIODS.map(
  (period) => ({ value: period, label: PRICE_PERIOD_LABELS[period] }),
);

const ACTIVITY_TYPE_OPTIONS: SelectOption<ActivityType>[] =
  SELECTABLE_ACTIVITY_TYPES.map((type) => ({
    value: type,
    label: ACTIVITY_TYPE_LABELS[type],
  }));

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
}: ActivityFormProps) {
  const categories = useCategories();
  const { form, updateField, addLanguage, errors, submit, hasUnsavedChanges } =
    useActivityForm({ initialForm, isPublished, onSubmit });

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
      <Text style={styles.eyebrow}>ACTIVITY SETUP</Text>
      <Text style={styles.title} accessibilityRole="header">
        {initialForm ? "Edit" : "Create"} an{" "}
        {form.type === "event" ? "event" : "activity"}
      </Text>
      <Text style={styles.subtitle}>
        Share the details families need to find and choose your activity.
      </Text>

      <Select
        label="Activity type"
        placeholder="Choose a type"
        options={ACTIVITY_TYPE_OPTIONS}
        value={form.type}
        onChange={(value) => updateField("type", value)}
        error={errors.type}
      />

      {form.type === "event" ? (
        <Select
          label="Event type"
          placeholder="Choose an event type"
          options={EVENT_TYPE_OPTIONS}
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
          Details
        </Text>
      </View>

      <TextField
        label="Title"
        value={form.title}
        onChangeText={(text) => updateField("title", text)}
        error={errors.title}
      />
      <TextField
        label="Description"
        value={form.description}
        onChangeText={(text) => updateField("description", text)}
        error={errors.description}
        multiline
      />

      <Select
        label="Category"
        placeholder="Choose a category"
        options={categoryOptions(categories.data)}
        value={form.category}
        onChange={(value) => updateField("category", value)}
        error={errors.category}
      />
      <View style={styles.tutoring}>
        <Text style={styles.tutoringLabel}>Private tutoring</Text>
        <Switch
          accessibilityLabel="Private tutoring"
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
        label="Age ranges"
        placeholder="Choose age ranges"
        options={AGE_OPTIONS}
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
          Place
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
          Weekly schedule (
          {form.type === "whole_year" ? "required" : "optional"})
        </Text>
      </View>

      {form.type !== "whole_year" ? (
        <>
          <DateField
            label="Start date"
            placeholder="Choose a date"
            value={form.startDate}
            onChange={(value) => updateField("startDate", value)}
            error={errors.startDate}
          />
          <DateField
            label="End date"
            placeholder="Choose a date"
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
          Price
        </Text>
      </View>

      <NumberField
        label="Price (€)"
        value={form.price}
        onChange={(value) => updateField("price", value)}
        parse={parsePrice}
        error={errors.price}
      />
      <Select
        label="Price period"
        placeholder="Choose a period"
        options={PRICE_PERIOD_OPTIONS}
        value={form.pricePeriod}
        onChange={(value) => updateField("pricePeriod", value)}
        error={errors.pricePeriod}
      />
      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.switchLabel}>No limit of participants</Text>
          <Text style={styles.switchHint}>
            Only if any number of people can join.
          </Text>
        </View>
        <Switch
          accessibilityLabel="No limit of participants"
          value={form.unlimitedParticipants}
          onValueChange={(value) => updateField("unlimitedParticipants", value)}
          trackColor={{ true: colors.primary, false: colors.border }}
        />
      </View>
      {form.unlimitedParticipants ? null : (
        <NumberField
          label="Maximum participants"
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

const styles = StyleSheet.create({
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
  title: { color: colors.text, fontSize: 28, fontWeight: "800", marginTop: 4 },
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
