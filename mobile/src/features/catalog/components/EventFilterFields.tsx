import { Pressable, StyleSheet, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { MultiSelect } from "@/components/MultiSelect";
import { EVENT_TYPE_OPTIONS } from "@/lib/eventTypes";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { type EventFilters, NO_EVENT_FILTERS } from "../eventFilters";

export function EventFilterFields({
  filters,
  onChange,
}: Readonly<{
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
}>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <MultiSelect
        label="Event types"
        options={EVENT_TYPE_OPTIONS}
        values={filters.types}
        onChange={(types) => onChange({ ...filters, types })}
        placeholder="Any event type"
      />
      <DateField
        label="Events from"
        value={filters.from}
        onChange={(from) => onChange({ ...filters, from })}
        maximumDate={filters.until}
        placeholder="Any start date"
      />
      <DateField
        label="Events until"
        value={filters.until}
        onChange={(until) => onChange({ ...filters, until })}
        minimumDate={filters.from}
        placeholder="Any end date"
        error={
          filters.from && filters.until && filters.from > filters.until
            ? "End date must be on or after start date."
            : undefined
        }
      />
      {filters.types.length > 0 || filters.from || filters.until ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange(NO_EVENT_FILTERS)}
        >
          <Text style={styles.reset}>Clear event filters</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { gap: 8, marginBottom: 8 },
    reset: { color: colors.primaryDark, fontWeight: "700", paddingVertical: 8 },
  });
