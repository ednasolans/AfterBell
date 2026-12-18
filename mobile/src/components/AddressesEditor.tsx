import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type TranslationKey } from "@/lib/i18n/i18n";

import { TextField } from "@/components/TextField";
import {
  EMPTY_ADDRESS_FORM,
  type AddressErrors,
  type AddressForm,
} from "@/lib/addresses";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

const ADDRESS_FIELDS: {
  field: keyof AddressForm;
  label: TranslationKey;
  placeholder: { key: TranslationKey } | string;
}[] = [
  { field: "street", label: "street", placeholder: { key: "cMajor" } },
  { field: "number", label: "number", placeholder: "1" },
  { field: "floor", label: "floor", placeholder: { key: "optional" } },
  { field: "door", label: "door", placeholder: { key: "optional" } },
  { field: "postalCode", label: "postalCode", placeholder: "25001" },
  { field: "city", label: "city", placeholder: "Lleida" },
  { field: "province", label: "province", placeholder: "Lleida" },
  { field: "country", label: "country", placeholder: { key: "spain" } },
];

type AddressesEditorProps = {
  addresses: AddressForm[];
  onChange: (addresses: AddressForm[]) => void;
  // One set of errors per address, in the same order
  errors?: AddressErrors[];
};

// List of the places where a provider offers its activities.
// The first address is the main one and cannot be removed, so there is always one.
export function AddressesEditor({
  addresses,
  onChange,
  errors = [],
}: Readonly<AddressesEditorProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  function updateAddress(index: number, changes: Partial<AddressForm>) {
    onChange(
      addresses.map((address, i) =>
        i === index ? { ...address, ...changes } : address,
      ),
    );
  }

  function removeAddress(index: number) {
    onChange(addresses.filter((_, i) => i !== index));
  }

  return (
    <View style={styles.container}>
      <Text style={styles.hint}>
        {t("addEveryPlaceWhereYouOfferActivities")}
      </Text>

      {addresses.map((address, index) => {
        const number = index + 1;
        const isMain = index === 0;
        return (
          // The inputs are controlled (their text comes from `addresses`), so
          // using the position as key is safe when an address is removed
          <View key={`address-${number}`} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>
                {isMain ? t("mainAddress") : t("addressNumber", { number })}
              </Text>
              {isMain ? null : (
                <Pressable
                  onPress={() => removeAddress(index)}
                  accessibilityRole="button"
                  accessibilityLabel={t("removeAddressNumber", { number })}
                  hitSlop={8}
                >
                  <Text style={styles.removeText}>✕</Text>
                </Pressable>
              )}
            </View>

            {ADDRESS_FIELDS.map(({ field, label, placeholder }) => (
              <TextField
                key={field}
                label={`${t(label)} ${number}`}
                placeholder={
                  typeof placeholder === "string"
                    ? placeholder
                    : t(placeholder.key)
                }
                value={address[field]}
                onChangeText={(text) => updateAddress(index, { [field]: text })}
                error={errors[index]?.[field]}
              />
            ))}
          </View>
        );
      })}

      <Pressable
        onPress={() => onChange([...addresses, EMPTY_ADDRESS_FORM])}
        accessibilityRole="button"
        style={styles.addButton}
      >
        <Text style={styles.addButtonText}>{t("addAnotherAddress")}</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 16 },
    hint: { color: colors.textMuted, marginBottom: 12 },
    card: {
      padding: 12,
      paddingBottom: 0,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      marginBottom: 12,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    cardTitle: { fontSize: 15, fontWeight: "600" },
    removeText: { fontSize: 16, color: colors.danger },
    addButton: {
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.primaryDark,
    },
    addButtonText: { color: colors.primaryDark, fontWeight: "600" },
  });
