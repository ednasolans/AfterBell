import { useTranslation } from "react-i18next";
import {
  Alert,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useChangeMarketplaceItemStatus } from "../hooks/useChangeMarketplaceItemStatus";
import { type MarketplaceItem } from "../types";
import { ActionButton } from "./ActionButton";

type MarkAsSoldButtonProps = {
  item: MarketplaceItem;
  style?: StyleProp<ViewStyle>;
};

// Marks a published item as sold, after confirming
export function MarkAsSoldButton({
  item,
  style,
}: Readonly<MarkAsSoldButtonProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const changeStatus = useChangeMarketplaceItemStatus();

  // The item leaves the search for every other family, so the seller confirms
  function confirm() {
    Alert.alert(
      t("markAsSold"),
      t("confirmMarkItemAsSold", { title: item.title }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("markAsSold"),
          onPress: () => changeStatus.mutate({ id: item.id, status: "sold" }),
        },
      ],
    );
  }

  return (
    <View style={style}>
      <ActionButton
        label={t("markAsSold")}
        accessibilityLabel={t("markTitleAsSold", { title: item.title })}
        icon="checkmark-circle-outline"
        tone="primary"
        onPress={confirm}
        busy={changeStatus.isPending}
      />
      {changeStatus.isError ? (
        <Text style={styles.error}>
          {t("theStatusCouldNotBeChangedPlease")}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    error: { color: colors.danger, fontSize: 12, marginTop: 4 },
  });
