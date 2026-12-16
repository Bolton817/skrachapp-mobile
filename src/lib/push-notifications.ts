import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { apiFetch } from "@/lib/api-client";
import { BrandColors } from "@/theme/tokens";

const PUSH_TOKEN_KEY = "skrachart:expo-push-token";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Requests OS notification permission on physical devices and registers the
 * device's Expo push token with the shared Skrachart backend.
 */
export async function registerDeviceForPushNotifications(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) {
    return null;
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Skrach Art Updates",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: BrandColors.burntOrange,
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const token = tokenRes.data;
    if (!token) return null;

    await apiFetch("/api/v1/notifications/push-token", {
      method: "POST",
      body: {
        token,
        platform: Platform.OS === "ios" ? "ios" : "android",
        deviceId: Device.modelId || Device.modelName || undefined,
      },
    });

    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    return token;
  } catch {
    // Non-fatal in Expo Go / unconfigured EAS projectId dev sessions
    return null;
  }
}

export async function unregisterDevicePushToken(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!stored) return;
    await apiFetch("/api/v1/notifications/push-token", {
      method: "DELETE",
      body: { token: stored },
    });
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
  } catch {
    // Ignore cleanup errors during logout
  }
}

export function resolveNotificationRoute(data?: Record<string, unknown>): string {
  const type = typeof data?.type === "string" ? data.type.toUpperCase() : "";
  const relatedEntityId =
    typeof data?.relatedEntityId === "string" ? data.relatedEntityId.trim() : "";

  if (type.includes("NEW_MESSAGE") || type.includes("CHAT") || type.includes("MESSAGE")) {
    return relatedEntityId
      ? `/ops/chat/${encodeURIComponent(relatedEntityId)}`
      : "/ops/chat";
  }
  if (type.includes("PIN_RESET")) return "/ops/assignments";
  if (type.includes("SHOP_PRODUCT")) return "/ops/products";
  if (type.includes("NEW_ARTIST_APPLICATION")) return "/ops/artist-applications";
  if (type.includes("ARTIST_APPLICATION")) return "/apply/artist";
  if (type.includes("ORDER") || type.includes("PAYMENT")) return "/orders";
  if (type.includes("TASK")) return "/(tabs)/ops";
  if (type.includes("ARTWORK") || type.includes("MEDIA") || type.includes("MODERATION")) {
    return "/portfolio";
  }
  if (type.includes("WITHDRAWAL") || type.includes("PAYOUT")) return "/wallet";
  return "/notifications";
}
