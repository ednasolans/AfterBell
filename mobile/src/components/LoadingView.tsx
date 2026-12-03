import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

// Full-screen spinner while data is loading
export function LoadingView() {
  const { t } = useTranslation();
  return (
    <View
      style={styles.container}
      accessibilityLabel={t("loading")}
      accessibilityState={{ busy: true }}
    >
      <ActivityIndicator size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});
