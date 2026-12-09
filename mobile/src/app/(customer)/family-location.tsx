import { router } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";

import { FamilyLocationCard } from "@/features/family-profiles/components/FamilyLocationCard";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

// Opened to set the town (e.g. from the recommendations): back after saving
export default function FamilyLocationScreen() {
  const styles = useThemedStyles(createStyles);
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <FamilyLocationCard initiallyEditing onSaved={() => router.back()} />
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { padding: 16, backgroundColor: colors.background, flexGrow: 1 },
  });
