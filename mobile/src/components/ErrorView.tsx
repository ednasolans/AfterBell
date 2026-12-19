import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type ErrorViewProps = {
  message: string;
  onRetry: () => void;
};

// Full-screen error with a button to try again
export function ErrorView({ message, onRetry }: Readonly<ErrorViewProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={styles.button}
      >
        <Text style={styles.buttonText}>{t("tryAgain")}</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
      gap: 12,
    },
    message: { textAlign: "center", color: colors.danger },
    button: {
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 8,
      backgroundColor: colors.primary,
    },
    buttonText: { color: colors.white, fontWeight: "600" },
  });
