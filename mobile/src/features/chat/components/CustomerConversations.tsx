import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { colors } from "@/theme/colors";

import { useConversations } from "../hooks/useConversations";
import { type ChatContext, type Conversation } from "../types";

const CONTEXTS = ["marketplace", "enrolment"] as const;

type CustomerConversationsProps = {
  onOpen: (conversation: Conversation) => void;
};

export function CustomerConversations({
  onOpen,
}: Readonly<CustomerConversationsProps>) {
  const { t } = useTranslation();
  const [context, setContext] = useState<ChatContext>("marketplace");
  const conversations = useConversations(context);

  return (
    <View style={styles.screen}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("chatConversationType")}
        style={styles.switch}
      >
        {CONTEXTS.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: context === option }}
            onPress={() => setContext(option)}
            style={[styles.option, context === option && styles.selected]}
          >
            <Text style={styles.optionText}>
              {t(option === "marketplace" ? "marketplace" : "chatActivities")}
            </Text>
          </Pressable>
        ))}
      </View>
      {conversations.isPending && <LoadingView />}
      {conversations.isError && !conversations.data && (
        <ErrorView
          message={t("chatListLoadFailed")}
          onRetry={() => void conversations.refetch()}
        />
      )}
      {conversations.data && (
        <FlatList
          contentContainerStyle={styles.list}
          data={conversations.data}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <ConversationRow conversation={item} onPress={() => onOpen(item)} />
          )}
          refreshing={conversations.isRefetching}
          onRefresh={() => void conversations.refetch()}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {t(
                context === "marketplace"
                  ? "chatNoMarketplaceConversations"
                  : "chatNoActivityConversations",
              )}
            </Text>
          }
        />
      )}
    </View>
  );
}

function ConversationRow({
  conversation,
  onPress,
}: Readonly<{ conversation: Conversation; onPress: () => void }>) {
  const { t, i18n } = useTranslation();
  const {
    context,
    subject,
    otherName,
    isOpen,
    isOwner,
    lastMessage,
    lastMessageAt,
    createdAt,
  } = conversation;
  const isMarketplace = context === "marketplace";
  const date = new Date(lastMessageAt ?? createdAt).toLocaleDateString(
    i18n.resolvedLanguage,
    { dateStyle: "medium" },
  );
  const marketplaceName = isOwner ? "chatBuyer" : "chatSeller";
  const fallbackName = isMarketplace ? marketplaceName : "provider";

  return (
    <Pressable style={styles.row} accessibilityRole="button" onPress={onPress}>
      <View style={styles.rowHeader}>
        <Text style={styles.subject} numberOfLines={1}>
          {subject ?? t(isMarketplace ? "chatMarketplaceItem" : "activity")}
        </Text>
        <Text style={styles.meta}>{date}</Text>
      </View>
      <View style={styles.rowHeader}>
        <Text style={styles.name} numberOfLines={1}>
          {otherName ?? t(fallbackName)}
        </Text>
        {!isOpen && <Text style={styles.meta}>{t("chatClosed")}</Text>}
      </View>
      <Text style={styles.meta} numberOfLines={1}>
        {lastMessage ?? t("chatNoMessages")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  switch: {
    flexDirection: "row",
    margin: 16,
    padding: 4,
    gap: 4,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  option: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  selected: { backgroundColor: colors.primarySoft },
  optionText: { color: colors.primaryDark, fontWeight: "700" },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8, flexGrow: 1 },
  row: {
    gap: 4,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowHeader: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  subject: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "700" },
  name: { flex: 1, color: colors.text, fontWeight: "600" },
  meta: { color: colors.textMuted },
  empty: { color: colors.textMuted, textAlign: "center", marginTop: 24 },
});
