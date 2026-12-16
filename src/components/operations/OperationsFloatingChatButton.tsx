import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useRouter, useSegments } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppSession } from "@/context/app-session-context";
import {
  isOperationsChatSegments,
  isOperationsZoneSegments,
  useOperationsPin,
} from "@/context/operations-pin-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";

const OPS_CHAT_POLL_INTERVAL_MS = 30_000;

interface ChatUnreadResponse {
  totalUnreadCount?: number;
  conversations?: Array<{ unreadCount?: number }>;
}

/**
 * Floating circular coral Management Chat button mirroring
 * webapp/src/components/operations/operations-floating-chat-button.tsx.
 * Visible on every unlocked Operations screen except Chat itself.
 */
export function OperationsFloatingChatButton() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { role } = useAppSession();
  const { isUnlocked } = useOperationsPin();

  const [appActive, setAppActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      setAppActive(next === "active");
    });
    return () => sub.remove();
  }, []);

  const isStaff = role === "ADMIN" || role === "MANAGEMENT";
  const inOps = isOperationsZoneSegments(segments);
  const inChat = isOperationsChatSegments(segments);
  const onOpsTab = segments[0] === "(tabs)" && segments[1] === "ops";
  const shouldShow = isStaff && isUnlocked && inOps && !inChat;

  const unreadQuery = useQuery({
    queryKey: ["ops", "chat", "summary"],
    queryFn: () => apiFetch<ChatUnreadResponse>("/api/v1/chat"),
    enabled: shouldShow && appActive,
    refetchInterval: shouldShow && appActive ? OPS_CHAT_POLL_INTERVAL_MS : false,
    staleTime: 10_000,
  });

  if (!shouldShow) return null;

  const data = unreadQuery.data;
  const unreadCount =
    typeof data?.totalUnreadCount === "number"
      ? data.totalUnreadCount
      : Array.isArray(data?.conversations)
        ? data.conversations.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0)
        : 0;

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);
  const bottomOffset = onOpsTab
    ? Math.max(88, insets.bottom + 76)
    : Math.max(22, insets.bottom + 16);

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        router.push("/ops/chat");
      }}
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0
          ? `Management Chat, ${unreadCount} unread message${unreadCount === 1 ? "" : "s"}`
          : "Open Management Chat"
      }
      style={({ pressed }) => [
        styles.fab,
        {
          bottom: bottomOffset,
          backgroundColor: colors.primary,
          borderColor: colors.background,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <MessageCircle size={22} color="#FFFFFF" strokeWidth={2.2} />
      {unreadCount > 0 ? (
        <View
          style={[
            styles.badge,
            {
              borderColor: colors.background,
            },
          ]}
        >
          <Text style={styles.badgeText}>{badgeLabel}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 18,
    zIndex: 45,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#E05A36",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.45,
        shadowRadius: 14,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: "0 10px 28px -4px rgba(224,90,54,0.55)",
      },
    }),
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#DC2626",
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 12,
  },
});
