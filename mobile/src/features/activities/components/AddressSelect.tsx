import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Select, type SelectOption } from "@/components/Select";
import { formatAddress } from "@/lib/addresses";

import { useMyAddresses } from "../hooks/useMyAddresses";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

const LABEL = "place";

type AddressSelectProps = {
  value: string | null;
  onChange: (addressId: string) => void;
  error?: string;
};

// Chooses one of the addresses of the provider. Handles its own loading,
// error and empty states so that the rest of the form can still be filled in.
export function AddressSelect({ value, onChange, error }: Readonly<AddressSelectProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const addresses = useMyAddresses();

  if (addresses.isPending) {
    return <Message text={t("loadingYourAddresses")} />;
  }

  if (addresses.isError) {
    return (
      <Message text={t("yourAddressesCouldNotBeLoaded")} error={error}>
        <Pressable
          onPress={() => addresses.refetch()}
          accessibilityRole="button"
        >
          <Text style={styles.link}>{t("tryAgain")}</Text>
        </Pressable>
      </Message>
    );
  }

  if (addresses.data.length === 0) {
    return (
      <Message text={t("addYourAddressesInYourTechnicalSheet")} error={error} />
    );
  }

  const options: SelectOption<string>[] = addresses.data.map((address) => ({
    value: address.id,
    label: formatAddress(address),
  }));

  return (
    <Select
      label={t(LABEL)}
      placeholder={t("chooseWhereItTakesPlace")}
      options={options}
      value={value}
      onChange={onChange}
      error={error}
    />
  );
}

type MessageProps = {
  text: string;
  error?: string;
  children?: React.ReactNode;
};

// Same label as the Select, with a message instead of the options
function Message({ text, error, children }: Readonly<MessageProps>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{LABEL}</Text>
      <Text style={styles.message}>{text}</Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 16 },
    label: { fontSize: 14, fontWeight: "600", marginBottom: 4 },
    message: { color: colors.textMuted },
    link: { color: colors.primaryDark, fontWeight: "600", marginTop: 4 },
    error: { color: "red", fontSize: 12, marginTop: 4 },
  });
