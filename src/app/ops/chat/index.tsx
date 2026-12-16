import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { ArrowLeft, MessageCircle, Search, X } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  AppState,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

export const CHAT_POLL_INTERVAL_MS = 12_000;

export interface ChatConversation {
  contact: {
    id: string;
    name: string;
    image: string | null;
    role: string;
  };
  latestMessage: string;
  latestMessageAt: string;
  unreadCount: number;
}

interface ChatListResponse {
  conversations: ChatConversation[];
  totalUnreadCount?: number;
}

function formatConversationTimestamp(iso: string): string {
  const dateObj = new Date(iso);
  if (Number.isNaN(dateObj.getTime()) || dateObj.getTime() <= 0) return "";
  const now = new Date();
  if (dateObj.toDateString() === now.toDateString()) {
    return dateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return dateObj.toLocaleDateString([], { day: "numeric", month: "short" });
}

function ChatListBody() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [searchQuery, setSearchQuery] = useState("");
  const [appActive, setAppActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      setAppActive(next === "active");
    });
    return () => sub.remove();
  }, []);

  const query = useQuery({
    queryKey: ["ops", "chat", "conversations"],
    queryFn: () => apiFetch<ChatListResponse>("/api/v1/chat"),
    refetchInterval: appActive ? CHAT_POLL_INTERVAL_MS : false,
  });

  const conversations = query.data?.conversations ?? [];

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (conv) =>
        String(conv.contact?.name || "").toLowerCase().includes(q) ||
        String(conv.contact?.role || "").toLowerCase().includes(q) ||
        String(conv.latestMessage || "").toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  const handleOpenConversation = (conv: ChatConversation) => {
    Haptics.selectionAsync().catch(() => {});

    // Optimistically clear unread badge in cache immediately (matches webapp UX)
    if (conv.unreadCount > 0) {
      queryClient.setQueryData<ChatListResponse>(["ops", "chat", "conversations"], (prev) => {
        if (!prev) return prev;
        const updated = prev.conversations.map((c) =>
          c.contact.id === conv.contact.id ? { ...c, unreadCount: 0 } : c
        );
        const totalUnreadCount = updated.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
        return { ...prev, conversations: updated, totalUnreadCount };
      });
      void queryClient.invalidateQueries({ queryKey: ["ops", "chat", "summary"] });
    }

    router.push({
      pathname: "/ops/chat/[userId]",
      params: {
        userId: conv.contact.id,
        name: conv.contact.name,
        role: conv.contact.role,
        ...(conv.contact.image ? { image: conv.contact.image } : {}),
      },
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      {/* Webapp-matching Sidebar Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(12, insets.top + 8),
            borderBottomColor: colors.border,
            backgroundColor: colors.card,
          },
        ]}
      >
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)/ops");
            }
          }}
          style={styles.backRow}
        >
          <ArrowLeft size={14} color={colors.mutedForeground} />
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>
            Back to Operations Hub
          </Text>
        </Pressable>

        <Text style={[styles.title, { color: colors.foreground }]}>Messages</Text>

        <View
          style={[
            styles.searchWrap,
            { backgroundColor: colors.inputBg, borderColor: colors.border },
          ]}
        >
          <Search size={15} color={colors.mutedForeground} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search chats..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
            returnKeyType="search"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <X size={15} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.card }}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(28, insets.bottom + 16) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => {
              void query.refetch();
            }}
            tintColor={colors.primary}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        {query.isLoading ? (
          <View style={{ padding: Spacing.md, gap: 10 }}>
            <Skeleton height={64} borderRadius={Radii.md} />
            <Skeleton height={64} borderRadius={Radii.md} />
            <Skeleton height={64} borderRadius={Radii.md} />
          </View>
        ) : filteredConversations.length === 0 ? (
          <View style={{ padding: Spacing.lg }}>
            <EmptyState
              icon={<MessageCircle size={26} color={colors.mutedForeground} />}
              title={searchQuery.trim() ? "No matching chats" : "No conversations yet"}
              description={
                searchQuery.trim()
                  ? "Try a different staff name, role, or message keyword."
                  : "Management and Admin staff threads will appear here automatically."
              }
            />
          </View>
        ) : (
          filteredConversations.map((conv) => {
            const isGroup = conv.contact.id === "GLOBAL_STAFF_HQ";
            const hasUnread = conv.unreadCount > 0;
            const displayDate = formatConversationTimestamp(conv.latestMessageAt);

            return (
              <Pressable
                key={conv.contact.id}
                onPress={() => handleOpenConversation(conv)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    borderBottomColor: colors.border,
                    backgroundColor: pressed
                      ? colors.muted
                      : hasUnread
                        ? "rgba(16, 185, 129, 0.10)"
                        : colors.card,
                  },
                ]}
              >
                {isGroup ? (
                  <View style={[styles.groupAvatar, { backgroundColor: colors.primarySoft }]}>
                    <MessageCircle size={20} color={colors.primary} />
                  </View>
                ) : (
                  <Avatar uri={conv.contact.image} name={conv.contact.name} size={42} />
                )}

                <View style={styles.rowBody}>
                  <View style={styles.rowTop}>
                    <Text
                      numberOfLines={1}
                      style={[styles.name, { color: colors.foreground }]}
                    >
                      {conv.contact.name}
                    </Text>
                    {displayDate ? (
                      <Text
                        style={[
                          styles.timestamp,
                          {
                            color: hasUnread ? "#10B981" : colors.mutedForeground,
                            fontWeight: hasUnread ? "700" : "500",
                          },
                        ]}
                      >
                        {displayDate}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.rowBottom}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.preview,
                        {
                          color: hasUnread ? colors.foreground : colors.mutedForeground,
                          fontWeight: hasUnread ? "600" : "400",
                        },
                      ]}
                    >
                      {conv.latestMessage}
                    </Text>

                    {hasUnread ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadBadgeText}>
                          {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

export default function OpsChatListScreen() {
  return (
    <OperationsPinGuard>
      <ChatListBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    paddingVertical: 2,
  },
  backText: {
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  listContent: {
    flexGrow: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "700",
  },
  timestamp: {
    fontSize: 11,
  },
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  preview: {
    flex: 1,
    fontSize: 12.5,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBadgeText: {
    color: "#FFFFFF",
    fontSize: 10.5,
    fontWeight: "800",
  },
});
