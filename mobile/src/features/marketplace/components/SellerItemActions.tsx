import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";

import { useChangeMarketplaceItemStatus } from "../hooks/useChangeMarketplaceItemStatus";
import { useDeleteMarketplaceItem } from "../hooks/useDeleteMarketplaceItem";
import { type MarketplaceItem } from "../types";

type SellerItemActionsProps = {
  item: MarketplaceItem;
  onEdit: () => void;
  // After the item has been deleted, e.g. to leave its detail screen
  onDeleted?: () => void;
};

type ActionButtonProps = {
  label: string;
  // Includes the title, so the buttons of each item have their own name
  accessibilityLabel: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  tone: "primary" | "danger";
  onPress: () => void;
  busy?: boolean;
};

function ActionButton({
  label,
  accessibilityLabel,
  icon,
  tone,
  onPress,
  busy = false,
}: Readonly<ActionButtonProps>) {
  const isDanger = tone === "danger";
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: busy, busy }}
      style={[
        styles.button,
        isDanger ? styles.dangerButton : styles.primaryButton,
        busy && styles.buttonBusy,
      ]}
    >
      <Ionicons
        name={icon}
        size={16}
        color={isDanger ? colors.danger : colors.primaryDark}
      />
      <Text style={isDanger ? styles.dangerText : styles.primaryText}>
        {label}
      </Text>
    </Pressable>
  );
}

// What a seller can do with one of its items: edit it (only while it is
// published), mark it as sold or publish it again, and delete it
export function SellerItemActions({
  item,
  onEdit,
  onDeleted,
}: Readonly<SellerItemActionsProps>) {
  const { t } = useTranslation();
  const changeStatus = useChangeMarketplaceItemStatus();
  const deleteItem = useDeleteMarketplaceItem();
  const isSold = item.status === "sold";

  // The item leaves the search for every other family, so the seller confirms
  function confirmMarkAsSold() {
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

  // Deleting cannot be undone, so the seller has to confirm it
  function confirmDelete() {
    Alert.alert(
      t("deleteItem"),
      t("confirmDeleteItem", { title: item.title }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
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
            label={t("edit")}
            accessibilityLabel={t("editTitle", { title: item.title })}
            icon="create-outline"
            tone="primary"
            onPress={onEdit}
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
          />
        ) : (
          <ActionButton
            label={t("markAsSold")}
            accessibilityLabel={t("markTitleAsSold", { title: item.title })}
            icon="checkmark-circle-outline"
            tone="primary"
            onPress={confirmMarkAsSold}
            busy={changeStatus.isPending}
          />
        )}
        <ActionButton
          label={t("delete")}
          accessibilityLabel={t("deleteTitle", { title: item.title })}
          icon="trash-outline"
          tone="danger"
          onPress={confirmDelete}
          busy={deleteItem.isPending}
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

const styles = StyleSheet.create({
  container: { gap: 6 },
  // Wraps when the labels are long (Spanish, Catalan)
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 8,
  },
  button: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  primaryButton: { backgroundColor: colors.primarySoft },
  dangerButton: { backgroundColor: "#fff0f0" },
  buttonBusy: { opacity: 0.4 },
  primaryText: { color: colors.primaryDark, fontWeight: "700" },
  dangerText: { color: colors.danger, fontWeight: "700" },
  error: { color: colors.danger, textAlign: "right" },
});
