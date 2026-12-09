import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import {
  Home,
  PlaySquare,
  Plus,
  Settings,
  ShoppingBag,
  User,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { BrandColors, Radii } from "@/theme/tokens";
import type { UserRole } from "@/types/api";

interface NavItemConfig {
  routeName: string;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  isCenterFab?: boolean;
}

export function getNavItemsForRole(role: UserRole): NavItemConfig[] {
  const home: NavItemConfig = { routeName: "home", label: "Home", icon: Home };
  const media: NavItemConfig = { routeName: "media", label: "Media", icon: PlaySquare };
  const shop: NavItemConfig = { routeName: "shop", label: "Shop", icon: ShoppingBag };
  const profile: NavItemConfig = { routeName: "profile", label: "Profile", icon: User };

  if (role === "STUDENT" || role === "ARTIST") {
    return [
      home,
      media,
      { routeName: "studio", label: "Studio", icon: Plus, isCenterFab: true },
      shop,
      profile,
    ];
  }

  if (role === "MANAGEMENT" || role === "ADMIN") {
    return [
      home,
      media,
      { routeName: "ops", label: "Ops", icon: Settings, isCenterFab: true },
      shop,
      profile,
    ];
  }

  return [home, media, shop, profile];
}

const ISLAND_PADDING_X = 6;
const BLOB_INSET = 4;

export interface FloatingBottomNavProps {
  state: {
    index: number;
    routes: ReadonlyArray<{ key: string; name: string }>;
  };
  navigateToTab: (routeKey: string) => void;
}

/**
 * Native Floating Glass Bottom Navigation Island with animated sliding pill
 * and role-based center FAB — mirroring webapp/src/components/layout/bottom-nav.tsx.
 */
export function FloatingBottomNav({ state, navigateToTab }: FloatingBottomNavProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { role } = useAppSession();

  const items = useMemo(() => getNavItemsForRole(role), [role]);
  const activeRouteName = state.routes[state.index]?.name ?? "home";
  const activeVisualIndex = items.findIndex((item) => item.routeName === activeRouteName);

  const [islandWidth, setIslandWidth] = useState(0);

  const blobX = useSharedValue(0);
  const blobWidth = useSharedValue(56);
  const blobOpacity = useSharedValue(0);
  const blobScale = useSharedValue(1);

  useEffect(() => {
    if (islandWidth <= 0 || activeVisualIndex < 0) {
      blobOpacity.value = withTiming(0, { duration: 150 });
      return;
    }

    const innerWidth = islandWidth - ISLAND_PADDING_X * 2;
    const slotWidth = innerWidth / items.length;
    const activeItem = items[activeVisualIndex];

    if (activeItem?.isCenterFab) {
      const fabCenterX = ISLAND_PADDING_X + slotWidth * activeVisualIndex + slotWidth / 2 - 22;
      blobX.value = withSpring(fabCenterX, { damping: 20, stiffness: 220 });
      blobWidth.value = withSpring(44, { damping: 20, stiffness: 220 });
      blobScale.value = withTiming(0.7, { duration: 180 });
      blobOpacity.value = withTiming(0, { duration: 180 });
      return;
    }

    const targetWidth = Math.max(44, slotWidth - BLOB_INSET * 2);
    const targetX = ISLAND_PADDING_X + slotWidth * activeVisualIndex + BLOB_INSET;

    blobX.value = withSpring(targetX, { damping: 18, stiffness: 210 });
    blobWidth.value = withSpring(targetWidth, { damping: 18, stiffness: 210 });
    blobScale.value = withSpring(1, { damping: 16, stiffness: 220 });
    blobOpacity.value = withTiming(1, { duration: 180 });
  }, [activeVisualIndex, islandWidth, items, blobX, blobWidth, blobOpacity, blobScale]);

  const blobAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: blobX.value }, { scale: blobScale.value }],
    width: blobWidth.value,
    opacity: blobOpacity.value,
  }));

  const isMediaRoute = activeRouteName === "media";

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outer,
        {
          bottom: Math.max(10, insets.bottom + 6),
        },
      ]}
    >
      <View
        onLayout={(e) => setIslandWidth(e.nativeEvent.layout.width)}
        style={[
          styles.island,
          {
            borderColor: isMediaRoute
              ? "rgba(255, 255, 255, 0.14)"
              : colors.navIslandBorder,
            backgroundColor: isMediaRoute
              ? "rgba(18, 18, 18, 0.86)"
              : colors.navIslandBg,
            shadowOpacity: isDark || isMediaRoute ? 0.55 : 0.2,
          },
        ]}
      >
        {Platform.OS !== "web" ? (
          <BlurView
            intensity={isDark || isMediaRoute ? 45 : 65}
            tint={isDark || isMediaRoute ? "dark" : "light"}
            style={[StyleSheet.absoluteFill, styles.blurFill]}
          />
        ) : null}

        {/* Sliding Oval Patch Indicator */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.blob,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primaryBorder,
            },
            blobAnimatedStyle,
          ]}
        />

        {items.map((item, idx) => {
          const isActive = idx === activeVisualIndex;
          const Icon = item.icon;

          const onPress = () => {
            Haptics.selectionAsync().catch(() => {});
            const targetRoute = state.routes.find((r) => r.name === item.routeName);
            if (!targetRoute || isActive) return;
            navigateToTab(targetRoute.key);
          };

          if (item.isCenterFab) {
            return (
              <Pressable
                key={item.routeName}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={item.label}
                onPress={onPress}
                style={styles.tabSlot}
              >
                <View
                  style={[
                    styles.fabCircle,
                    {
                      borderColor: isMediaRoute ? "#0F0F0F" : colors.background,
                      transform: [{ scale: isActive ? 1.06 : 1 }],
                    },
                  ]}
                >
                  <Icon size={21} color="#FFFFFF" strokeWidth={2.5} />
                </View>
                <Text
                  style={[
                    styles.fabLabel,
                    {
                      color: isActive
                        ? BrandColors.burntOrange
                        : isMediaRoute
                          ? "rgba(255,255,255,0.72)"
                          : colors.mutedForeground,
                      fontWeight: isActive ? "700" : "600",
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          }

          const tintColor = isActive
            ? colors.primary
            : isMediaRoute
              ? "rgba(255, 255, 255, 0.70)"
              : colors.mutedForeground;

          return (
            <Pressable
              key={item.routeName}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              onPress={onPress}
              style={styles.tabSlot}
            >
              <Icon size={19} color={tintColor} strokeWidth={isActive ? 2.4 : 2} />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: tintColor,
                    fontWeight: isActive ? "700" : "500",
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: "absolute",
    left: 12,
    right: 12,
    alignItems: "center",
    zIndex: 50,
  },
  island: {
    width: "100%",
    maxWidth: 440,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: ISLAND_PADDING_X,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    elevation: 10,
  },
  blurFill: {
    borderRadius: 18,
    overflow: "hidden",
  },
  blob: {
    position: "absolute",
    left: 0,
    top: 7,
    height: 38,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  tabSlot: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    zIndex: 10,
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 12,
  },
  fabCircle: {
    width: 44,
    height: 44,
    marginTop: -22,
    borderRadius: Radii.full,
    backgroundColor: BrandColors.burntOrange,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: BrandColors.burntOrange,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  fabLabel: {
    fontSize: 10,
    lineHeight: 12,
    marginTop: 2,
  },
});
