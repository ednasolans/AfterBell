import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { formatDate, fromIsoDate, toIsoDate } from "@/lib/dates";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { SelectField } from "./SelectField";

type DateFieldProps = {
  label: string;
  placeholder: string;
  // ISO date (YYYY-MM-DD), or null if it has not been chosen
  value: string | null;
  onChange: (value: string) => void;
  // The first date that can be chosen
  minimumDate?: string | null;
  // The last date that can be chosen (e.g. today for a date of birth)
  maximumDate?: string | null;
  error?: string;
  // Lets the screen decide which calendar is open (e.g. only one of two
  // fields). Without them, the field keeps its own state.
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  // With a controlled field, the screen can draw the calendar itself (with
  // DateCalendar), e.g. at full width under two fields in a row
  hasOwnCalendar?: boolean;
};

// Android opens the system dialog; iOS shows the calendar under the field; the
// web uses the browser's date input, because the native pickers do not exist there
export function DateField({
  label,
  placeholder,
  value,
  onChange,
  minimumDate,
  maximumDate,
  error,
  isOpen: controlledIsOpen,
  onOpenChange,
  hasOwnCalendar = false,
}: Readonly<DateFieldProps>) {
  const [ownIsOpen, setOwnIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? ownIsOpen;
  const setIsOpen = onOpenChange ?? setOwnIsOpen;
  const minimum = minimumDate ? fromIsoDate(minimumDate) : undefined;
  const maximum = maximumDate ? fromIsoDate(maximumDate) : undefined;
  const pickerDate = initialPickerDate(value, minimum, maximum);

  if (Platform.OS === "web") {
    return (
      <WebDateField
        label={label}
        value={value}
        onChange={onChange}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        error={error}
      />
    );
  }

  function handleChange(isoDate: string) {
    setIsOpen(false);
    onChange(isoDate);
  }

  function handlePress() {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: pickerDate,
        mode: "date",
        minimumDate: minimum,
        maximumDate: maximum,
        onValueChange: (_event, date) => handleChange(toIsoDate(date)),
      });
    } else {
      setIsOpen(!isOpen);
    }
  }

  return (
    <>
      <SelectField
        label={label}
        text={value ? formatDate(value) : ""}
        placeholder={placeholder}
        onPress={handlePress}
        error={error}
        isActive={isOpen}
      />
      {isOpen && !hasOwnCalendar ? (
        <DateCalendar
          value={value}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleChange}
        />
      ) : null}
    </>
  );
}

type CalendarProps = {
  value: string | null;
  minimumDate?: string | null;
  maximumDate?: string | null;
  onChange: (value: string) => void;
};

function initialPickerDate(
  value: string | null,
  minimum?: Date,
  maximum?: Date,
): Date {
  return value ? fromIsoDate(value) : (minimum ?? maximum ?? new Date());
}

// The iOS calendar, shown in line
export function DateCalendar({
  value,
  minimumDate,
  maximumDate,
  onChange,
}: Readonly<CalendarProps>) {
  const { colors } = useTheme();
  const minimum = minimumDate ? fromIsoDate(minimumDate) : undefined;
  const maximum = maximumDate ? fromIsoDate(maximumDate) : undefined;

  return (
    <DateTimePicker
      value={initialPickerDate(value, minimum, maximum)}
      mode="date"
      display="inline"
      // The app is always light: following a phone in dark mode would show
      // light text on a light background
      themeVariant="light"
      accentColor={colors.primary}
      minimumDate={minimum}
      maximumDate={maximum}
      onValueChange={(_event, date) => onChange(toIsoDate(date))}
    />
  );
}

type WebDateFieldProps = Omit<
  DateFieldProps,
  "placeholder" | "isOpen" | "onOpenChange" | "hasOwnCalendar"
>;

// The browser already gives ISO dates (YYYY-MM-DD) and applies min and max.
// Clearing the input gives "", which is not reported: the value stays chosen.
function WebDateField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  error,
}: Readonly<WebDateFieldProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <input
        type="date"
        aria-label={label}
        value={value ?? ""}
        min={minimumDate ?? undefined}
        max={maximumDate ?? undefined}
        onChange={(event) => {
          if (event.target.value) {
            onChange(event.target.value);
          }
        }}
        style={{
          ...webInputStyle(colors),
          borderColor: error ? colors.danger : colors.border,
        }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

// The same look as SelectField, written as CSS for the DOM input
const webInputStyle = (colors: ThemeColors) =>
  ({
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: 14,
    padding: "10px 12px",
    fontSize: 16,
    fontFamily: "inherit",
    color: colors.text,
    backgroundColor: colors.surface,
  }) as const;

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 16 },
    label: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
    },
    error: { color: colors.danger, fontSize: 12, marginTop: 4 },
  });
