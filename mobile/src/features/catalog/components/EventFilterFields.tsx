import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { DateCalendar, DateField } from "@/components/DateField";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { type EventFilters } from "../eventFilters";

export function EventFilterFields({
  filters,
  onChange,
}: Readonly<{
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  // Only one calendar is open at a time
  const [openField, setOpenField] = useState<"from" | "until" | null>(null);
  const isRangeInvalid =
    filters.from !== null &&
    filters.until !== null &&
    filters.from > filters.until;

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.rowField}>
          <DateField
            label={t("eventStartDate")}
            value={filters.from}
            onChange={(from) => onChange({ ...filters, from })}
            maximumDate={filters.until}
            isOpen={openField === "from"}
            hasOwnCalendar
            onOpenChange={(open) => setOpenField(open ? "from" : null)}
            placeholder={t("anyStartDate")}
          />
        </View>
        <View style={styles.rowField}>
          <DateField
            label={t("eventEndDate")}
            value={filters.until}
            onChange={(until) => onChange({ ...filters, until })}
            minimumDate={filters.from}
            isOpen={openField === "until"}
            hasOwnCalendar
            onOpenChange={(open) => setOpenField(open ? "until" : null)}
            placeholder={t("anyEndDate")}
          />
        </View>
      </View>
      <View style={styles.calendar}>
        {openField === "from" ? (
          <DateCalendar
            value={filters.from}
            maximumDate={filters.until}
            onChange={(from) => {
              setOpenField(null);
              onChange({ ...filters, from });
            }}
          />
        ) : null}
        {openField === "until" ? (
          <DateCalendar
            value={filters.until}
            minimumDate={filters.from}
            onChange={(until) => {
              setOpenField(null);
              onChange({ ...filters, until });
            }}
          />
        ) : null}
      </View>
      {isRangeInvalid ? (
        <Text style={styles.error}>{t("endDateMustBeOnOrAfterStartDate")}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: { flexDirection: "row", gap: 12 },
    rowField: { flex: 1 },
    // The inline calendar is drawn a little to the left of the centre
    calendar: { paddingLeft: 12 },
    error: {
      color: colors.danger,
      fontSize: 12,
      marginTop: -8,
      marginBottom: 16,
    },
  });
