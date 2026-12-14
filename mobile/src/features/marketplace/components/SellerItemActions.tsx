import { useTranslation } from "react-i18next";
import { Alert, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useChangeMarketplaceItemStatus } from "../hooks/useChangeMarketplaceItemStatus";
import { useDeleteMarketplaceItem } from "../hooks/useDeleteMarketplaceItem";
import { type MarketplaceItem } from "../types";
import { ActionButton } from "./ActionButton";
import { MarkAsSoldButton } from "./MarkAsSoldButton";

type SellerItemActionsProps = {
  item: MarketplaceItem;
  onEdit: () => void;
  // After the item has been deleted, e.g. to leave its detail screen
  onDeleted?: () => void;
  // false when the screen shows that button somewhere else (My items)
  showMarkAsSold?: boolean;
};

// What a seller can do with one of its items: edit it (only while it is
// published), mark it as sold or publish it again, and delete it
export function SellerItemActions({
  item,
  onEdit,
  onDeleted,
  showMarkAsSold = true,
}: Readonly<SellerItemActionsProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const changeStatus = useChangeMarketplaceItemStatus();
  const deleteItem = useDeleteMarketplaceItem();
  const isSold = item.status === "sold";

  // Deleting cannot be undone, so the seller has to confirm it
  function confirmDelete() {
    Alert.alert(
      t("deleteItem"),
      t("confirmDeleteItem", { title: item.title }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("deleteItemButton"),
          style: "destructive",
          onPress: () => deleteItem.mutate(item.id, { onSuccess: onDeleted }),
        },
      ],
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.actions}>
        {isSold ? null : (
          <ActionButton
            label={t("editItemButton")}
            accessibilityLabel={t("editTitle", { title: item.title })}
            icon="create-outline"
            tone="primary"
            onPress={onEdit}
            style={styles.grow}
          />
        )}
        {isSold ? (
          <ActionButton
            label={t("publishAgain")}
            accessibilityLabel={t("publishTitleAgain", { title: item.title })}
            icon="refresh-outline"
            tone="primary"
            onPress={() =>
              changeStatus.mutate({ id: item.id, status: "published" })
            }
            busy={changeStatus.isPending}
            style={styles.grow}
          />
        ) : null}
        {isSold || !showMarkAsSold ? null : (
          <MarkAsSoldButton item={item} style={styles.grow} />
        )}
        <ActionButton
          label={t("deleteItemButton")}
          accessibilityLabel={t("deleteItemTitle", { title: item.title })}
          icon="trash-outline"
          tone="danger"
          onPress={confirmDelete}
          busy={deleteItem.isPending}
          style={styles.grow}
        />
      </View>
      {changeStatus.isError ? (
        <Text style={styles.error}>
          {t("theStatusCouldNotBeChangedPlease")}
        </Text>
      ) : null}
      {deleteItem.isError ? (
        <Text style={styles.error}>{t("itemCouldNotBeDeleted")}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { gap: 6 },
    // One row: the buttons share the width
    actions: { flexDirection: "row", gap: 8 },
    grow: { flex: 1 },
    error: { color: colors.danger, textAlign: "right" },
  });
