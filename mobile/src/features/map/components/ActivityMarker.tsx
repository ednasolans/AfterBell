import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";

import { ACTIVITY_TYPE_LABEL_KEYS } from "@/lib/activityTypes";
import { useTheme } from "@/theme/ThemeProvider";

import { type MapActivity } from "../types";
import { CircleMarker } from "./CircleMarker";

const ACTIVITY_MARKER_SIZE = 32;

type ActivityMarkerProps = {
  activity: MapActivity;
  onPress: () => void;
};

// The marker of one activity alone in its position. Events have their own
// colour and a calendar; activities (whole_year and temporary) a group of
// people, so they can also be told apart without seeing the colours.
export function ActivityMarker({
  activity,
  onPress,
}: Readonly<ActivityMarkerProps>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const isEvent = activity.type === "event";

  return (
    <CircleMarker
      coordinates={activity.coordinates}
      identifier={activity.id}
      mix={isEvent ? "events" : "activities"}
      size={ACTIVITY_MARKER_SIZE}
      accessibilityLabel={`${t(ACTIVITY_TYPE_LABEL_KEYS[activity.type])}: ${activity.title}`}
      onPress={onPress}
    >
      <Ionicons
        name={isEvent ? "calendar" : "people"}
        size={16}
        color={colors.white}
      />
    </CircleMarker>
  );
}
