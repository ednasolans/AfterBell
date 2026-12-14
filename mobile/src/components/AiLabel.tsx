import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";

type AiLabelProps = {
  // What the AI wrote, e.g. "AI summary"
  text: string;
};

// Marks content written by the AI, so customers can tell it from the rest
export function AiLabel({ text }: Readonly<AiLabelProps>) {
  return (
    <View style={styles.label}>
      <Ionicons name="sparkles-outline" size={14} color={colors.primaryDark} />
      <Text style={styles.labelText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { flexDirection: "row", alignItems: "center", gap: 5 },
  labelText: { color: colors.primaryDark, fontSize: 12, fontWeight: "800" },
});
