import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

// Logo and name of the app: the title of the customer headers and the home
export function BrandTitle() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <View style={styles.logo}>
        <Ionicons name="notifications-outline" size={20} color={colors.white} />
      </View>
      <Text style={styles.brand}>AfterBell</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    logo: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.primaryDark,
      alignItems: "center",
      justifyContent: "center",
    },
    brand: { color: colors.text, fontSize: 22, fontWeight: "800" },
  });
