import { useTranslation } from "react-i18next";
import { Text, View, StyleSheet } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { colors } from "@/theme/colors";

import { useStartEnrolmentConversation } from "../hooks/useStartEnrolmentConversation";
import { useStartMarketplaceConversation } from "../hooks/useStartMarketplaceConversation";

type EntryProps = {
  sourceId: string;
  onOpen: (conversationId: string) => void;
};

export function EnrolmentChatButton({
  sourceId,
  onOpen,
}: Readonly<EntryProps>) {
  const { t } = useTranslation();
  const chat = useStartEnrolmentConversation();
  return (
    <StartChatButton
      label={t("chatOpenRequest")}
      onPress={() => chat.mutate(sourceId, { onSuccess: (id) => onOpen(id) })}
      loading={chat.isPending}
      failed={chat.isError}
    />
  );
}

export function MarketplaceChatButton({
  sourceId,
  onOpen,
}: Readonly<EntryProps>) {
  const { t } = useTranslation();
  const chat = useStartMarketplaceConversation();
  return (
    <StartChatButton
      label={t("chatContactSeller")}
      onPress={() => chat.mutate(sourceId, { onSuccess: (id) => onOpen(id) })}
      loading={chat.isPending}
      failed={chat.isError}
    />
  );
}

function StartChatButton({
  label,
  onPress,
  loading,
  failed,
}: Readonly<{
  label: string;
  onPress: () => void;
  loading: boolean;
  failed: boolean;
}>) {
  const { t } = useTranslation();
  return (
    <View style={styles.action}>
      <LoadingButton
        label={label}
        onPress={onPress}
        loading={loading}
        variant="outline"
      />
      {failed && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("chatOpenFailed")}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { gap: 4, marginTop: 6 },
  error: { color: colors.danger },
});
