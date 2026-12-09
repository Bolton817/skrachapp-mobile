import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { MessageSquare, Users } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Badge, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

interface ConversationSummary {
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

function ChatListBody() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["ops", "chat", "conversations"],
    queryFn: () => apiFetch<{ conversations: ConversationSummary[] }>("/api/v1/chat"),
    refetchInterval: 10_000,
  });

  const conversations = query.data?.conversations ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => {
            void query.refetch();
          }}
          tintColor={colors.primary}
        />
      }
    >
      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={66} borderRadius={Radii.lg} />
          <Skeleton height={66} borderRadius={Radii.lg} />
        </View>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} color={colors.primary} />}
          title="No conversations yet"
          description="Staff members will appear here automatically."
        />
      ) : (
        conversations.map((conv) => {
          const isGroup = conv.contact.id === "GLOBAL_STAFF_HQ";
          return (
            <Pressable
              key={conv.contact.id}
              onPress={() =>
                router.push({
                  pathname: "/ops/chat/[userId]",
                  params: { userId: conv.contact.id, name: conv.contact.name },
                })
              }
              style={[
                styles.row,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {isGroup ? (
                <View style={[styles.groupIcon, { backgroundColor: colors.primarySoft }]}>
                  <Users size={20} color={colors.primary} />
                </View>
              ) : (
                <Avatar uri={conv.contact.image} name={conv.contact.name} size={44} />
              )}

              <View style={styles.rowBody}>
                <View style={styles.rowTop}>
                  <Text
                    numberOfLines={1}
                    style={[styles.name, { color: colors.foreground }]}
                  >
                    {conv.contact.name}
                  </Text>
                  <Badge
                    label={isGroup ? "HQ" : conv.contact.role}
                    variant={isGroup ? "primary" : "outline"}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.preview, { color: colors.mutedForeground }]}
                >
                  {conv.latestMessage}
                </Text>
              </View>

              {conv.unreadCount > 0 ? (
                <View style={[styles.unreadDot, { backgroundColor: colors.primary }]}>
                  <Text style={styles.unreadText}>{conv.unreadCount}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })
      )}
    </ScrollView>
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
  container: {
    padding: Spacing.lg,
    gap: 10,
    paddingBottom: 36,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  groupIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "700",
  },
  preview: {
    fontSize: 12.5,
  },
  unreadDot: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
});
