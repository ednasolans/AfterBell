import { useTranslation } from "react-i18next";
import { type ReactNode, useEffect, useState } from "react";
import { Animated, StyleSheet, useWindowDimensions, View } from "react-native";

import { SegmentedControl } from "@/components/SegmentedControl";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { PROFILE_TABS, type ProfileTab } from "../profileTabs";

type ProfileTabsProps = {
  selected: ProfileTab;
  onSelect: (tab: ProfileTab) => void;
  favourites: ReactNode;
  requests: ReactNode;
  enrolments: ReactNode;
  // A provider accepted a request that the family has not seen yet (#260)
  enrolmentsDot?: boolean;
};

const SLIDE_DURATION_MS = 250;

// A selector on top and, below, the content of the chosen tab. The tabs are
// changed by tapping the selector: the content slides to the new one.
export function ProfileTabs({
  selected,
  onSelect,
  favourites,
  requests,
  enrolments,
  enrolmentsDot = false,
}: Readonly<ProfileTabsProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const index = PROFILE_TABS.indexOf(selected);
  // Starts at the chosen tab, so it does not slide when the screen opens
  const [translateX] = useState(() => new Animated.Value(-index * width));

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: -index * width,
      duration: SLIDE_DURATION_MS,
      useNativeDriver: true,
    }).start();
  }, [index, width, translateX]);

  const panels: Record<ProfileTab, ReactNode> = {
    favourites,
    requests,
    enrolments,
  };

  return (
    <View style={styles.container}>
      <SegmentedControl
        options={[
          { value: "favourites", label: t("favourites") },
          { value: "requests", label: t("requests") },
          {
            value: "enrolments",
            label: t("enrolments"),
            dotLabel: enrolmentsDot ? t("newEnrolments") : undefined,
          },
        ]}
        selected={selected}
        onSelect={onSelect}
        accessibilityLabel={t("profileSections")}
      />
      <View style={styles.viewport}>
        <Animated.View
          style={[
            styles.track,
            { width: width * PROFILE_TABS.length },
            { transform: [{ translateX }] },
          ]}
        >
          {PROFILE_TABS.map((tab) => (
            <View
              key={tab}
              style={{ width }}
              // The tab that is not shown is left out of the screen readers
              accessibilityElementsHidden={tab !== selected}
              importantForAccessibility={
                tab === selected ? "auto" : "no-hide-descendants"
              }
            >
              {panels[tab]}
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    viewport: { flex: 1, overflow: "hidden" },
    track: { flex: 1, flexDirection: "row" },
  });
