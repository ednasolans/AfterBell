import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorView } from "@/components/ErrorView";
import LoadingButton from "@/components/LoadingButton";
import { LoadingView } from "@/components/LoadingView";
import { colors } from "@/theme/colors";

import { useConversations } from "../hooks/useConversations";
import { useMessages } from "../hooks/useMessages";
import { useSendMessage } from "../hooks/useSendMessage";
import { type ChatContext, type Conversation } from "../types";
import { MESSAGE_MAX_LENGTH, prepareMessage } from "../validation";

type CustomerChatProps = {
  conversationId: string;
  context: ChatContext;
  userId: string;
};

export function CustomerChat({
  conversationId,
  context,
  userId,
}: Readonly<CustomerChatProps>) {
  const { t } = useTranslation();
  const conversations = useConversations(context);
  const conversation = conversations.data?.find(
    ({ id }) => id === conversationId,
  );

  if (!conversation && (conversations.isPending || conversations.isFetching))
    return <LoadingView />;
  if (!conversation && conversations.isError) {
    return (
      <ErrorView
        message={t("chatListLoadFailed")}
        onRetry={() => void conversations.refetch()}
      />
    );
  }
  if (!conversation) {
    return <Text style={styles.empty}>{t("chatConversationUnavailable")}</Text>;
  }

  return (
    <ChatThread
      key={conversation.id}
      conversation={conversation}
      userId={userId}
    />
  );
}

function ChatThread({
  conversation,
  userId,
}: Readonly<{ conversation: Conversation; userId: string }>) {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState("");
  const messages = useMessages(conversation.id);
  const send = useSendMessage(conversation.id);
  const isMarketplace = conversation.context === "marketplace";
  const topicColor = isMarketplace ? "#9ee3da" : colors.accent;
  const topicSoft = isMarketplace ? colors.primarySoft : "#fff3c9";
  const draftBody = prepareMessage(draft);

  function sendDraft() {
    if (!conversation.isOpen || !draftBody || send.isPending) return;
    send.mutate(draftBody, {
      onSuccess: () => setDraft(""),
    });
  }

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[styles.subjectBar, { backgroundColor: topicColor }]}>
          <Text style={styles.subject} accessibilityRole="header">
            {conversation.subject ??
              t(isMarketplace ? "chatMarketplaceItem" : "activity")}
          </Text>
        </View>

        {messages.isPending && <LoadingView />}
        {messages.isError && !messages.data && (
          <ErrorView
            message={t("chatMessagesLoadFailed")}
            onRetry={() => void messages.refetch()}
          />
        )}
        {messages.data && (
          <FlatList
            inverted
            keyboardShouldPersistTaps="handled"
            data={[...messages.data].reverse()}
            keyExtractor={({ id }) => id}
            contentContainerStyle={styles.messages}
            ListEmptyComponent={
              <Text style={styles.empty}>{t("chatNoMessages")}</Text>
            }
            renderItem={({ item }) => {
              const own = item.senderId === userId;
              return (
                <View
                  testID={`chat-message-${item.id}`}
                  style={[
                    styles.bubble,
                    own ? styles.outgoing : styles.incoming,
                    { backgroundColor: own ? topicColor : topicSoft },
                  ]}
                >
                  <Text style={styles.body}>{item.body}</Text>
                  <Text style={styles.time}>
                    {new Date(item.createdAt).toLocaleTimeString(
                      i18n.resolvedLanguage,
                      { hour: "numeric", minute: "2-digit" },
                    )}
                  </Text>
                </View>
              );
            }}
          />
        )}

        {!conversation.isOpen && (
          <Text style={styles.closed}>{t("chatReadOnly")}</Text>
        )}
        {conversation.isOpen && messages.data && (
          <View style={styles.composer}>
            {send.isError && (
              <Text accessibilityRole="alert" style={styles.error}>
                {t("chatSendFailed")}
              </Text>
            )}
            <View style={styles.composerRow}>
              <TextInput
                accessibilityLabel={t("chatWriteMessage")}
                placeholder={t("chatWriteMessage")}
                placeholderTextColor={colors.textMuted}
                value={draft}
                onChangeText={(text) => {
                  setDraft(text);
                  if (send.isError) send.reset();
                }}
                editable={!send.isPending}
                maxLength={MESSAGE_MAX_LENGTH}
                multiline
                style={styles.input}
              />
              <LoadingButton
                label={t("chatSend")}
                onPress={sendDraft}
                disabled={!draftBody}
                loading={send.isPending}
              />
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  subjectBar: { paddingHorizontal: 16, paddingVertical: 12 },
  subject: { color: colors.text, fontSize: 17, fontWeight: "700" },
  messages: { gap: 8, padding: 16 },
  bubble: { maxWidth: "82%", padding: 10, borderRadius: 14, gap: 4 },
  outgoing: { alignSelf: "flex-end" },
  incoming: { alignSelf: "flex-start" },
  body: { color: colors.text, fontSize: 16 },
  time: { color: colors.text, alignSelf: "flex-end", fontSize: 12 },
  empty: { color: colors.textMuted, textAlign: "center", margin: 20 },
  closed: { color: colors.textMuted, padding: 16, textAlign: "center" },
  composer: {
    padding: 12,
    gap: 6,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composerRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    color: colors.text,
  },
  error: { color: colors.danger },
});
