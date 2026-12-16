import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, type Href } from "expo-router";
import { Bell, CheckCheck } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { resolveNotificationRoute } from "@/lib/push-notifications";
import { Radii, Spacing } from "@/theme/tokens";
import type { NotificationItemDTO } from "@/types/api";

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["notifications", "all"],
    queryFn: () =>
      apiFetch<{ notifications: NotificationItemDTO[] }>("/api/v1/notifications"),
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      apiFetch("/api/v1/notifications", {
        method: "PATCH",
        body: { action: "markAsRead", notificationId },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/notifications", {
        method: "PATCH",
        body: { action: "markAllAsRead" },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const notifications = query.data?.notifications ?? [];
  const hasUnread = notifications.some((n) => !n.isRead);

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
      {hasUnread ? (
        <View style={styles.topAction}>
          <Button
            title="Mark all as read"
            variant="outline"
            size="sm"
            loading={markAllMutation.isPending}
            onPress={() => markAllMutation.mutate()}
            leftIcon={<CheckCheck size={14} color={colors.foreground} />}
          />
        </View>
      ) : null}

      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={74} borderRadius={Radii.lg} />
          <Skeleton height={74} borderRadius={Radii.lg} />
          <Skeleton height={74} borderRadius={Radii.lg} />
        </View>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={22} color={colors.primary} />}
          title="All caught up"
          description="Likes, comments, order updates, and studio alerts will appear here."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {notifications.map((notif) => (
            <Pressable
              key={notif.id}
              onPress={() => {
                if (!notif.isRead) markReadMutation.mutate(notif.id);
                const target = resolveNotificationRoute({
                  type: notif.type,
                  relatedEntityId: notif.relatedEntityId ?? undefined,
                });
                if (target && target !== "/notifications") {
                  router.push(target as Href);
                }
              }}
              style={[
                styles.item,
                {
                  backgroundColor: notif.isRead ? colors.card : colors.primarySoft,
                  borderColor: notif.isRead ? colors.border : colors.primaryBorder,
                },
              ]}
            >
              <View style={styles.itemHeader}>
                <View style={styles.titleWrap}>
                  {!notif.isRead ? (
                    <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                  ) : null}
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {notif.title}
                  </Text>
                </View>
                <Text style={[styles.time, { color: colors.mutedForeground }]}>
                  {formatRelativeTime(notif.createdAt)}
                </Text>
              </View>
              <Text style={[styles.body, { color: colors.mutedForeground }]}>
                {notif.body}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: 12,
    paddingBottom: 36,
  },
  topAction: {
    alignItems: "flex-end",
  },
  item: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 5,
  },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  time: {
    fontSize: 11.5,
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
  },
});
