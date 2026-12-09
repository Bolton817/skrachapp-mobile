import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Bell, Moon, Search, Sun } from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";
import type { NotificationSummaryDTO } from "@/types/api";

const logoSource = require("@/assets/images/skrachapp-logo.png");

export function TopNav() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const { user, isAuthenticated } = useAppSession();

  const { data: notifSummary } = useQuery({
    queryKey: ["notifications", "summary"],
    queryFn: () => apiFetch<NotificationSummaryDTO>("/api/v1/notifications?summary=1"),
    enabled: isAuthenticated,
    refetchInterval: 30_000,
  });

  const unreadCount = notifSummary?.unreadCount ?? 0;

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingTop: insets.top + 6,
          backgroundColor: colors.topBarBg,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <Pressable
          accessibilityLabel="Skrach Art Home"
          onPress={() => router.navigate("/(tabs)/home")}
          style={styles.brand}
        >
          <Image source={logoSource} style={styles.logo} contentFit="contain" />
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            accessibilityLabel="Search Skrach Art"
            onPress={() => router.push("/search")}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: colors.muted,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Search size={18} color={colors.foreground} strokeWidth={2.1} />
          </Pressable>

          <Pressable
            accessibilityLabel="Toggle Light or Dark Theme"
            onPress={toggleTheme}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: colors.muted,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            {isDark ? (
              <Sun size={18} color={colors.gold} strokeWidth={2.1} />
            ) : (
              <Moon size={18} color={colors.foreground} strokeWidth={2.1} />
            )}
          </Pressable>

          <Pressable
            accessibilityLabel="Notifications"
            onPress={() => router.push("/notifications")}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: colors.muted,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Bell size={18} color={colors.foreground} strokeWidth={2.1} />
            {unreadCount > 0 ? (
              <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                <Text style={styles.badgeText}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>

          <Pressable
            accessibilityLabel="Open Profile"
            onPress={() => router.navigate("/(tabs)/profile")}
            style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
          >
            <Avatar
              uri={user?.image}
              name={user?.name ?? "Skrach Art"}
              size={34}
              ringColor={isAuthenticated ? colors.primary : undefined}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 40,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    width: 112,
    height: 30,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.full,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: Radii.full,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
  },
});
