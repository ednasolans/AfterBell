import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { type BottomTabNavigationOptions, Tabs } from "expo-router/js-tabs";
import { router } from "expo-router";
import { type ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandTitle } from "@/components/BrandTitle";
import { NotificationDot } from "@/components/NotificationDot";
import { useUnseenEnrolments } from "@/features/enrolments/hooks/useUnseenEnrolments";
import { ActiveProfileSelector } from "@/features/family-profiles/components/ActiveProfileSelector";
import { SettingsButton } from "@/features/profile/components/SettingsButton";
import { useStackHeaderOptions } from "@/theme/header";
import { useTheme } from "@/theme/ThemeProvider";

// The default height (49) is too short for the icon and the label: the bottom
// of the letters is cut, and a taller one leaves the content stuck to the
// top. A custom height must include the bottom inset.
const TAB_BAR_HEIGHT = 54;

type IconName = ComponentProps<typeof Ionicons>["name"];

type TabIconProps = Parameters<
  NonNullable<BottomTabNavigationOptions["tabBarIcon"]>
>[0];

// Filled icon for the active tab, outline for the rest
function tabIcon(active: IconName, inactive: IconName) {
  return function TabIcon({ focused, size }: TabIconProps) {
    const { colors } = useTheme();
    return (
      <Ionicons
        name={focused ? active : inactive}
        size={size}
        color={focused ? colors.primaryDark : colors.textMuted}
      />
    );
  };
}

const ProfileIcon = tabIcon("person", "person-outline");

// The profile icon has a dot while a provider has accepted a request that the
// family has not seen yet in its Enrolments tab (#260)
function ProfileTabIcon(props: Readonly<TabIconProps>) {
  const { hasUnseen } = useUnseenEnrolments();
  return (
    <View>
      <ProfileIcon {...props} />
      {hasUnseen ? <NotificationDot style={styles.tabDot} /> : null}
    </View>
  );
}

function CustomerHeaderRight() {
  return <ActiveProfileSelector />;
}

// The profile has the cog of the settings next to the active profile
function ProfileHeaderRight() {
  return (
    <View style={styles.profileHeaderRight}>
      <ActiveProfileSelector />
      <SettingsButton onPress={() => router.push("/settings")} />
    </View>
  );
}

// The header leaves no margin on the right: 16 is the one of the content
const styles = StyleSheet.create({
  profileHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginRight: 16,
  },
  tabDot: { position: "absolute", top: -2, right: -4 },
});

// Main navigation of the customer area. Detail screens are in the parent
// stack, so they open over the tabs
export default function CustomerTabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const headerOptions = useStackHeaderOptions();
  const { hasUnseen } = useUnseenEnrolments();

  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        sceneStyle: { backgroundColor: colors.background },
        headerTitle: BrandTitle,
        headerTitleAlign: "left",
        headerRight: CustomerHeaderRight,
        tabBarActiveTintColor: colors.primaryDark,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          height: TAB_BAR_HEIGHT + insets.bottom,
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="customer-home"
        // The home draws its own header, with the active profile
        options={{
          title: t("home"),
          headerShown: false,
          tabBarIcon: tabIcon("home", "home-outline"),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{ title: t("map"), tabBarIcon: tabIcon("map", "map-outline") }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: t("chat"),
          tabBarIcon: tabIcon("chatbubbles", "chatbubbles-outline"),
        }}
      />
      <Tabs.Screen
        name="marketplace"
        options={{
          title: t("marketplace"),
          tabBarIcon: tabIcon("storefront", "storefront-outline"),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("profile"),
          headerRight: ProfileHeaderRight,
          tabBarIcon: ProfileTabIcon,
          tabBarAccessibilityLabel: hasUnseen
            ? `${t("profile")}, ${t("newEnrolments")}`
            : undefined,
        }}
      />
    </Tabs>
  );
}
