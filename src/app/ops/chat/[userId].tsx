import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageCircle,
  MoreVertical,
  Send,
  Trash2,
} from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";
import { CHAT_POLL_INTERVAL_MS, type ChatConversation } from "./index";

interface ChatMessageDTO {
  id: string;
  content: string;
  senderId?: string | null;
  isRead?: boolean;
  createdAt: string;
  sender?: { name: string; role: string } | null;
}

type TimelineRow =
  | { type: "date"; key: string; label: string }
  | { type: "message"; key: string; message: ChatMessageDTO };

function formatDateHeading(iso: string): string {
  const dateObj = new Date(iso);
  if (Number.isNaN(dateObj.getTime())) return "Today";
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (dateObj.toDateString() === today.toDateString()) return "Today";
  if (dateObj.toDateString() === yesterday.toDateString()) return "Yesterday";
  return dateObj.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMessageTime(iso: string): string {
  const dateObj = new Date(iso);
  if (Number.isNaN(dateObj.getTime())) return "";
  return dateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ChatThreadBody() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    userId: string;
    name?: string;
    role?: string;
    image?: string;
  }>();
  const userId = typeof params.userId === "string" ? params.userId : "";

  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { user, role: myRole } = useAppSession();
  const listRef = useRef<FlatList<TimelineRow>>(null);

  const [draft, setDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === "active");

  const isGroup = userId === "GLOBAL_STAFF_HQ";

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      setAppActive(next === "active");
    });
    return () => sub.remove();
  }, []);

  // Resolve contact info from route params or cached conversation list (deep-link support)
  const cachedConversations = queryClient.getQueryData<{
    conversations?: ChatConversation[];
  }>(["ops", "chat", "conversations"])?.conversations;

  const fallbackContact = useMemo(
    () => cachedConversations?.find((c) => c.contact.id === userId)?.contact,
    [cachedConversations, userId]
  );

  const contactName =
    (typeof params.name === "string" && params.name) ||
    fallbackContact?.name ||
    (isGroup ? "Management Chat" : "Staff Thread");
  const contactRole =
    (typeof params.role === "string" && params.role) ||
    fallbackContact?.role ||
    (isGroup ? "SYSTEM" : "MANAGEMENT");
  const contactImage =
    (typeof params.image === "string" && params.image) || fallbackContact?.image || null;

  const queryKey = ["ops", "chat", "thread", userId] as const;

  const query = useQuery({
    queryKey,
    queryFn: () =>
      apiFetch<{ messages: ChatMessageDTO[] }>(
        `/api/v1/chat/${encodeURIComponent(userId)}`
      ),
    enabled: Boolean(userId),
    refetchInterval: appActive ? CHAT_POLL_INTERVAL_MS : false,
  });

  // Optimistic message send mirroring webapp/src/app/app/chat/chat-client.tsx
  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      apiFetch<{ message: ChatMessageDTO }>(`/api/v1/chat/${encodeURIComponent(userId)}`, {
        method: "POST",
        body: { content },
      }),
    onMutate: async (content) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<{ messages: ChatMessageDTO[] }>(queryKey);
      const optimisticId = `optimistic-${Date.now()}`;
      const optimisticMessage: ChatMessageDTO = {
        id: optimisticId,
        content,
        senderId: user?.id ?? null,
        isRead: false,
        createdAt: new Date().toISOString(),
        sender: user ? { name: user.name, role: user.role } : null,
      };
      queryClient.setQueryData<{ messages: ChatMessageDTO[] }>(queryKey, (old) => ({
        messages: [...(old?.messages ?? []), optimisticMessage],
      }));
      setDraft("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
      return { previous, optimisticId };
    },
    onSuccess: (data, _content, ctx) => {
      queryClient.setQueryData<{ messages: ChatMessageDTO[] }>(queryKey, (old) => ({
        messages: (old?.messages ?? []).map((m) =>
          m.id === ctx?.optimisticId ? data.message : m
        ),
      }));
      void queryClient.invalidateQueries({ queryKey: ["ops", "chat", "conversations"] });
      void queryClient.invalidateQueries({ queryKey: ["ops", "chat", "summary"] });
    },
    onError: (err, content, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(queryKey, ctx.previous);
      }
      setDraft(content);
      Alert.alert(
        "Message Not Sent",
        err instanceof ApiError ? err.message : "Check your connection and try again."
      );
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: (messageId: string) =>
      apiFetch(`/api/v1/chat/${encodeURIComponent(userId)}?messageId=${encodeURIComponent(messageId)}`, {
        method: "DELETE",
      }),
    onSuccess: (_data, messageId) => {
      Haptics.selectionAsync().catch(() => {});
      queryClient.setQueryData<{ messages: ChatMessageDTO[] }>(queryKey, (old) => ({
        messages: (old?.messages ?? []).filter((m) => m.id !== messageId),
      }));
      void queryClient.invalidateQueries({ queryKey: ["ops", "chat", "conversations"] });
    },
    onError: (err) => {
      Alert.alert("Delete Failed", err instanceof ApiError ? err.message : "Could not delete message.");
    },
  });

  const deleteConversationMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/chat/${encodeURIComponent(userId)}`, { method: "DELETE" }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "chat"] });
      router.replace("/ops/chat");
    },
    onError: (err) => {
      Alert.alert(
        "Delete Failed",
        err instanceof ApiError ? err.message : "Could not delete conversation."
      );
    },
  });

  const messages = query.data?.messages ?? [];

  const timelineRows = useMemo<TimelineRow[]>(() => {
    const rows: TimelineRow[] = [];
    let lastDateLabel = "";

    for (const msg of messages) {
      const label = formatDateHeading(msg.createdAt);
      if (label !== lastDateLabel) {
        rows.push({ type: "date", key: `date-${label}-${msg.id}`, label });
        lastDateLabel = label;
      }
      rows.push({ type: "message", key: msg.id, message: msg });
    }
    return rows;
  }, [messages]);

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || sendMutation.isPending) return;
    sendMutation.mutate(clean);
  };

  const confirmDeleteMessage = (msg: ChatMessageDTO) => {
    const canDelete = msg.senderId === user?.id || myRole === "ADMIN";
    if (!canDelete || msg.id.startsWith("optimistic-")) return;

    Haptics.selectionAsync().catch(() => {});
    Alert.alert("Delete Message", "Remove this message from your view?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteMessageMutation.mutate(msg.id),
      },
    ]);
  };

  const confirmDeleteConversation = () => {
    setMenuOpen(false);
    if (isGroup) return;
    Alert.alert(
      "Delete Chat",
      "Are you sure you want to delete this entire conversation from your view?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Chat",
          style: "destructive",
          onPress: () => deleteConversationMutation.mutate(),
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      {/* Custom Webapp-Matching Chat Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(10, insets.top + 6),
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/ops/chat");
              }
            }}
            style={styles.iconBtn}
            accessibilityLabel="Back to conversations"
          >
            <ArrowLeft size={20} color={colors.foreground} />
          </Pressable>

          {isGroup ? (
            <View style={[styles.headerGroupIcon, { backgroundColor: colors.primarySoft }]}>
              <MessageCircle size={18} color={colors.primary} />
            </View>
          ) : (
            <Avatar uri={contactImage} name={contactName} size={36} />
          )}

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerName, { color: colors.foreground }]} numberOfLines={1}>
              {contactName}
            </Text>
            <Text
              style={[styles.headerRole, { color: colors.mutedForeground }]}
              numberOfLines={1}
            >
              {contactRole}
            </Text>
          </View>
        </View>

        {!isGroup ? (
          <Pressable
            onPress={() => setMenuOpen(true)}
            style={styles.iconBtn}
            accessibilityLabel="Conversation options"
          >
            <MoreVertical size={19} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      {/* Messages Timeline */}
      {query.isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={timelineRows}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            if (item.type === "date") {
              return (
                <View style={styles.datePillWrap}>
                  <View
                    style={[
                      styles.datePill,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.datePillText, { color: colors.mutedForeground }]}>
                      {item.label}
                    </Text>
                  </View>
                </View>
              );
            }

            const msg = item.message;
            const isMe = msg.senderId === user?.id;
            const canDelete = isMe || myRole === "ADMIN";

            return (
              <View style={[styles.msgRow, isMe ? styles.alignRight : styles.alignLeft]}>
                {isGroup && !isMe && msg.sender ? (
                  <Text style={[styles.senderLabel, { color: colors.mutedForeground }]}>
                    {msg.sender.name}{" "}
                    <Text style={styles.senderRoleTag}>({msg.sender.role})</Text>
                  </Text>
                ) : null}

                <Pressable
                  onLongPress={() => confirmDeleteMessage(msg)}
                  disabled={!canDelete}
                  style={({ pressed }) => [
                    styles.bubble,
                    isMe ? styles.bubbleMine : styles.bubbleTheirs,
                    {
                      backgroundColor: isMe ? colors.primary : colors.card,
                      borderColor: isMe ? colors.primary : colors.border,
                      opacity: pressed && canDelete ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      { color: isMe ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {msg.content}
                  </Text>

                  <View style={styles.metaRow}>
                    <Text
                      style={[
                        styles.metaTime,
                        { color: isMe ? "rgba(255,255,255,0.8)" : colors.mutedForeground },
                      ]}
                    >
                      {formatMessageTime(msg.createdAt)}
                    </Text>
                    {isMe ? (
                      msg.isRead ? (
                        <CheckCheck size={14} color="#BFDBFE" />
                      ) : (
                        <Check size={14} color="rgba(255,255,255,0.65)" />
                      )
                    ) : null}
                  </View>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {/* Composer */}
      <View
        style={[
          styles.composerWrap,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingBottom: Math.max(10, insets.bottom + 6),
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Type a message"
          placeholderTextColor={colors.mutedForeground}
          style={[
            styles.input,
            {
              backgroundColor: colors.inputBg,
              borderColor: colors.border,
              color: colors.foreground,
            },
          ]}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          multiline={false}
        />
        <Pressable
          disabled={!draft.trim() || sendMutation.isPending}
          onPress={handleSend}
          style={[
            styles.sendBtn,
            {
              backgroundColor: colors.primary,
              opacity: !draft.trim() || sendMutation.isPending ? 0.45 : 1,
            },
          ]}
        >
          {sendMutation.isPending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Send size={16} color="#FFFFFF" />
          )}
        </Pressable>
      </View>

      {/* Overflow Menu Modal (Delete Chat) */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuOpen(false)}>
          <View
            style={[
              styles.menuCard,
              {
                top: Math.max(54, insets.top + 48),
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Pressable
              onPress={confirmDeleteConversation}
              style={styles.menuItem}
              disabled={deleteConversationMutation.isPending}
            >
              <Trash2 size={16} color={colors.destructive} />
              <Text style={[styles.menuItemText, { color: colors.destructive }]}>
                Delete Chat
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerGroupIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerName: {
    fontSize: 15,
    fontWeight: "700",
  },
  headerRole: {
    fontSize: 11,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    gap: 8,
  },
  datePillWrap: {
    alignItems: "center",
    marginVertical: 8,
  },
  datePill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  datePillText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  msgRow: {
    maxWidth: "84%",
    gap: 3,
  },
  alignRight: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  alignLeft: {
    alignSelf: "flex-start",
    alignItems: "flex-start",
  },
  senderLabel: {
    fontSize: 10.5,
    fontWeight: "600",
    marginLeft: 4,
  },
  senderRoleTag: {
    fontSize: 9.5,
    opacity: 0.75,
  },
  bubble: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  bubbleMine: {
    borderTopRightRadius: 4,
  },
  bubbleTheirs: {
    borderTopLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    marginTop: 4,
  },
  metaTime: {
    fontSize: 10,
  },
  composerWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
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
  menuBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  menuCard: {
    position: "absolute",
    right: 14,
    minWidth: 168,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
