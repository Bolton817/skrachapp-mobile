import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { Send } from "lucide-react-native";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

interface ChatMessageDTO {
  id: string;
  content: string;
  senderId: string;
  createdAt: string;
  sender?: { name: string; role: string };
}

function ChatThreadBody() {
  const { userId, name } = useLocalSearchParams<{ userId: string; name?: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { user } = useAppSession();
  const listRef = useRef<FlatList<ChatMessageDTO>>(null);

  const [draft, setDraft] = useState("");
  const isGroup = userId === "GLOBAL_STAFF_HQ";

  const query = useQuery({
    queryKey: ["ops", "chat", "thread", userId],
    queryFn: () =>
      apiFetch<{ messages: ChatMessageDTO[] }>(`/api/v1/chat/${encodeURIComponent(userId || "")}`),
    enabled: Boolean(userId),
    refetchInterval: 6000,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      apiFetch(`/api/v1/chat/${encodeURIComponent(userId || "")}`, {
        method: "POST",
        body: { content },
      }),
    onSuccess: () => {
      setDraft("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "chat"] });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 150);
    },
  });

  const messages = query.data?.messages ?? [];

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || sendMutation.isPending) return;
    sendMutation.mutate(clean);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      {name ? (
        <View style={[styles.subBar, { borderBottomColor: colors.border }]}>
          <Text style={[styles.subBarText, { color: colors.mutedForeground }]}>
            {isGroup ? "All Management & Admin Staff" : `Direct Staff Thread · ${name}`}
          </Text>
        </View>
      ) : null}

      {query.isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.senderId === user?.id;
            return (
              <View style={[styles.bubbleWrap, mine ? styles.alignRight : styles.alignLeft]}>
                {!mine && isGroup && item.sender?.name ? (
                  <Text style={[styles.senderName, { color: colors.mutedForeground }]}>
                    {item.sender.name}
                  </Text>
                ) : null}
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: mine ? colors.primary : colors.card,
                      borderColor: mine ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      { color: mine ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {item.content}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      )}

      <View
        style={[
          styles.composerWrap,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingBottom: Math.max(12, insets.bottom + 6),
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message staff..."
          placeholderTextColor={colors.mutedForeground}
          style={[
            styles.input,
            { backgroundColor: colors.inputBg, color: colors.foreground },
          ]}
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
        <Pressable
          disabled={!draft.trim() || sendMutation.isPending}
          onPress={handleSend}
          style={[
            styles.sendBtn,
            { backgroundColor: draft.trim() ? colors.primary : colors.muted },
          ]}
        >
          {sendMutation.isPending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Send size={16} color={draft.trim() ? "#FFFFFF" : colors.mutedForeground} />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

export default function OpsChatThreadScreen() {
  return (
    <OperationsPinGuard>
      <ChatThreadBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  subBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  subBarText: {
    fontSize: 12,
    fontWeight: "600",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    padding: Spacing.lg,
    gap: 10,
  },
  bubbleWrap: {
    maxWidth: "82%",
    gap: 3,
  },
  alignRight: {
    alignSelf: "flex-end",
  },
  alignLeft: {
    alignSelf: "flex-start",
  },
  senderName: {
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 6,
  },
  bubble: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  composerWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderRadius: Radii.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
