import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { MultiSelect } from "@/components/MultiSelect";
import { NumberField } from "@/components/NumberField";
import { PriceField } from "@/components/PriceField";
import { Select } from "@/components/Select";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { parseInteger } from "@/lib/numbers";
import {
  formatAmount,
  PRICE_PERIOD_LABEL_KEYS,
  type PricePeriod,
} from "@/lib/price";
import { type AvailableFilters } from "@/lib/availableFilters";
import { type SearchFilters } from "@/lib/searchFilters";
import { useAvailableFilters } from "@/lib/useAvailableFilters";
import { useFilterForm } from "@/lib/useFilterForm";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

// The "any" option of the city and price period selectors (no filter)
const ANY = "";

type FilterPanelProps = {
  // The filters applied now
  filters: SearchFilters;
  onApply: (filters: SearchFilters) => void;
  onClose: () => void;
  // Extra controls of the screen, shown after the price (e.g. event dates),
  // and what to do when "Reset" is pressed for them
  children?: ReactNode;
  onReset?: () => void;
};

// Panel to choose the filters of the search. Nothing changes in the results
// until "Apply filters" is pressed with valid values.
export function FilterPanel({
  filters,
  onApply,
  onClose,
  children,
  onReset,
}: Readonly<FilterPanelProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { options: categoryOptions } = useCategoryLabels();
  const { t } = useTranslation();
  const available = useAvailableFilters();
  const { form, updateField, errors, reset, resetCount, apply } = useFilterForm(
    { initialFilters: filters, onApply },
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {t("filters")}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("closeFilters")}
              onPress={onClose}
              hitSlop={8}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>

          {/* A new key after a reset, so the number fields forget their text */}
          <ScrollView
            key={resetCount}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <MultiSelect
              label={t("category")}
              options={categoryOptions(
                available.data?.categories.map((name) => ({ name })),
              )}
              values={form.categories}
              onChange={(categories) => updateField("categories", categories)}
              placeholder={t("anyCategory")}
            />

            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t("age")}
            </Text>
            <View style={styles.row}>
              <View style={styles.rowField}>
                <NumberField
                  label={t("minimumAge")}
                  value={form.ageMin}
                  onChange={(age) => updateField("ageMin", age)}
                  parse={parseInteger}
                  placeholder="0"
                />
              </View>
              <View style={styles.rowField}>
                <NumberField
                  label={t("maximumAge")}
                  value={form.ageMax}
                  onChange={(age) => updateField("ageMax", age)}
                  parse={parseInteger}
                  placeholder="18"
                />
              </View>
            </View>
            {errors.age ? <Text style={styles.error}>{errors.age}</Text> : null}

            {available.isPending ? (
              <ActivityIndicator
                style={styles.status}
                accessibilityLabel={t("loadingCitiesAndPrices")}
              />
            ) : null}
            {available.isError ? (
              <View style={styles.status}>
                <Text style={styles.hint}>
                  {t("theCitiesAndPricesCouldNotBe")}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void available.refetch()}
                >
                  <Text style={styles.retry}>{t("tryAgain")}</Text>
                </Pressable>
              </View>
            ) : null}
            {available.data ? (
              <CityAndPrice
                available={available.data}
                form={form}
                updateField={updateField}
                priceError={errors.price}
              />
            ) : null}
            {children}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                reset();
                onReset?.();
              }}
              style={[styles.button, styles.resetButton]}
            >
              <Text style={styles.resetText}>{t("reset")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={apply}
              style={[styles.button, styles.applyButton]}
            >
              <Text style={styles.applyText}>{t("applyFilters")}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type CityAndPriceProps = {
  available: AvailableFilters;
  form: SearchFilters;
  updateField: <K extends keyof SearchFilters>(
    field: K,
    value: SearchFilters[K],
  ) => void;
  priceError?: string;
};

// The controls whose options come from the published activities
function CityAndPrice({
  available,
  form,
  updateField,
  priceError,
}: Readonly<CityAndPriceProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const range = available.prices.find(
    (price) => price.period === form.pricePeriod,
  );

  // Prices are only compared within one period: without a period, no prices
  function changePeriod(period: PricePeriod | typeof ANY) {
    updateField("pricePeriod", period === ANY ? null : period);
    if (period === ANY) {
      updateField("priceMin", null);
      updateField("priceMax", null);
    }
  }

  return (
    <>
      <Select
        label={t("city")}
        options={[
          { value: ANY, label: t("anyCity") },
          ...available.cities.map((city) => ({ value: city, label: city })),
        ]}
        value={form.city ?? ANY}
        onChange={(city) => updateField("city", city === ANY ? null : city)}
        placeholder={t("anyCity")}
      />

      <Select<PricePeriod | typeof ANY>
        label={t("pricePeriod")}
        options={[
          { value: ANY, label: t("anyPrice") },
          ...available.prices.map(({ period }) => ({
            value: period,
            label: t(PRICE_PERIOD_LABEL_KEYS[period]),
          })),
        ]}
        value={form.pricePeriod ?? ANY}
        onChange={changePeriod}
        placeholder={t("anyPrice")}
      />
      {range ? (
        <>
          <Text style={styles.hint}>
            {t("priceRangeHint", {
              period: t(PRICE_PERIOD_LABEL_KEYS[range.period]).toLowerCase(),
              min: formatAmount(range.min),
              max: formatAmount(range.max),
            })}
          </Text>
          <View style={styles.row}>
            <View style={styles.rowField}>
              <PriceField
                label={t("minimumPrice")}
                value={form.priceMin}
                onChange={(price) => updateField("priceMin", price)}
              />
            </View>
            <View style={styles.rowField}>
              <PriceField
                label={t("maximumPrice")}
                value={form.priceMax}
                onChange={(price) => updateField("priceMax", price)}
              />
            </View>
          </View>
        </>
      ) : null}
      {priceError ? <Text style={styles.error}>{priceError}</Text> : null}
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0, 0, 0, 0.4)",
    },
    sheet: {
      maxHeight: "90%",
      backgroundColor: colors.background,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: { fontSize: 18, fontWeight: "800", color: colors.text },
    content: { padding: 16 },
    sectionTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
    },
    row: { flexDirection: "row", gap: 12 },
    rowField: { flex: 1 },
    error: {
      color: colors.danger,
      fontSize: 12,
      marginTop: -8,
      marginBottom: 16,
    },
    hint: { color: colors.textMuted, marginBottom: 12 },
    status: { alignItems: "center", paddingVertical: 12, gap: 6 },
    retry: { color: colors.primaryDark, fontWeight: "700" },
    footer: {
      flexDirection: "row",
      gap: 12,
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    button: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 14,
      borderRadius: 14,
    },
    resetButton: { backgroundColor: colors.primarySoft },
    resetText: { color: colors.primaryDark, fontWeight: "700" },
    applyButton: { backgroundColor: colors.primary },
    applyText: { color: colors.white, fontWeight: "700" },
  });
