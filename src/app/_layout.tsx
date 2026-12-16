import { QueryClientProvider } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments, type Href } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { OperationsFloatingChatButton } from "@/components/operations/OperationsFloatingChatButton";
import { AppSessionProvider, useAppSession } from "@/context/app-session-context";
import { OperationsPinProvider } from "@/context/operations-pin-context";
import { ThemeProvider, useAppTheme } from "@/context/theme-context";
import { setUnauthorizedListener } from "@/lib/api-client";
import {
  buildVerifyRouteParams,
  clearPendingOtp,
  loadPendingOtp,
} from "@/lib/pending-otp-storage";
import { resolveNotificationRoute } from "@/lib/push-notifications";
import { queryClient } from "@/lib/query-client";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { colors, isDark } = useAppTheme();
  const { user, isAuthenticated, isPending, signOut } = useAppSession();
  const [hasHydrated, setHasHydrated] = useState(false);
  const segmentsRef = useRef<string[]>([]);
  segmentsRef.current = segments as string[];

  useEffect(() => {
    if (!isPending) {
      setHasHydrated(true);
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isPending]);

  useEffect(() => {
    setUnauthorizedListener(() => {
      // Never force-reset the user to login while they are in the middle of auth/OTP verification
      if (segmentsRef.current[0] === "(auth)") return;

      void signOut().then(() => {
        router.replace("/(auth)/login");
      });
    });
    return () => setUnauthorizedListener(null);
  }, [signOut, router]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      const target = resolveNotificationRoute(data);
      router.push(target as Href);
    });
    return () => sub.remove();
  }, [router]);

  useEffect(() => {
    if (!hasHydrated || isPending) return;

    const segmentList = segments as string[];
    const rootSegment = segmentList[0];
    const subSegment = segmentList[1];
    const inAuthGroup = rootSegment === "(auth)";
    const inLegalGroup = rootSegment === "legal";

    if (isAuthenticated && user?.status === "SUSPENDED") {
      if (!(inAuthGroup && subSegment === "suspended")) {
        router.replace("/(auth)/suspended");
      }
      return;
    }

    if (!isAuthenticated && !inAuthGroup && !inLegalGroup) {
      let cancelled = false;
      void loadPendingOtp().then((pending) => {
        if (cancelled) return;
        if (pending) {
          router.replace({
            pathname: "/(auth)/verify",
            params: buildVerifyRouteParams(pending),
          });
        } else {
          router.replace("/(auth)/login");
        }
      });
      return () => {
        cancelled = true;
      };
    }

    if (isAuthenticated && inAuthGroup) {
      void clearPendingOtp();
      router.replace("/(tabs)/home");
    }
  }, [hasHydrated, isPending, isAuthenticated, user?.status, segments, router]);

  // Only show blocking splash during initial boot so foreground session refetches never unmount the Stack
  if (!hasHydrated) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <BrandLogo width={180} height={54} />
        <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 18 }} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen
          name="profile/personal"
          options={{
            headerShown: true,
            title: "Personal Information",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="events/index"
          options={{
            headerShown: true,
            title: "All Events",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="events/[id]"
          options={{
            headerShown: true,
            title: "Event Details",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="programs/index"
          options={{
            headerShown: true,
            title: "All Programs",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="programs/[id]"
          options={{
            headerShown: true,
            title: "Program Details",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="workshops/index"
          options={{
            headerShown: true,
            title: "All Workshops",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="workshops/[id]"
          options={{
            headerShown: true,
            title: "Workshop Details",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="artists/[id]"
          options={{
            headerShown: true,
            title: "Artist Profile",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="shop/[slug]"
          options={{
            headerShown: true,
            title: "Product Details",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="shop/cart"
          options={{
            headerShown: true,
            title: "Shopping Cart",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="checkout/[id]"
          options={{
            headerShown: true,
            title: "Checkout",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="orders/index"
          options={{
            headerShown: true,
            title: "My Orders",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="subscribe"
          options={{
            headerShown: true,
            title: "Membership",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="upload"
          options={{
            headerShown: true,
            title: "Upload Artwork",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="portfolio"
          options={{
            headerShown: true,
            title: "My Portfolio",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="studio/products/index"
          options={{
            headerShown: true,
            title: "My Shop Products",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="studio/products/new"
          options={{
            headerShown: true,
            title: "New Product Listing",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="apply/artist"
          options={{
            headerShown: true,
            title: "Become an Artist",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="wallet"
          options={{
            headerShown: true,
            title: "Artist Wallet",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/chat/index"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="ops/chat/[userId]"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="ops/dashboard"
          options={{
            headerShown: true,
            title: "Admin Dashboard",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/assignments"
          options={{
            headerShown: true,
            title: "Task Assignments",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/temp-artists"
          options={{
            headerShown: true,
            title: "Artist & Media Ingestion",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/artist-applications"
          options={{
            headerShown: true,
            title: "Artist Applications",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/products"
          options={{
            headerShown: true,
            title: "Shop Product Reviews",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/content"
          options={{
            headerShown: true,
            title: "Content Moderation",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/workshops"
          options={{
            headerShown: true,
            title: "Initiatives Management",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/payouts"
          options={{
            headerShown: true,
            title: "Payouts & Finances",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/emails"
          options={{
            headerShown: true,
            title: "Emails & Newsletters",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/users"
          options={{
            headerShown: true,
            title: "User Management",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/orders"
          options={{
            headerShown: true,
            title: "Global Orders",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/subscriptions"
          options={{
            headerShown: true,
            title: "Subscriptions",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ops/moderation"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            headerShown: true,
            title: "Search",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="notifications"
          options={{
            headerShown: true,
            title: "Notifications",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: true,
            title: "Settings",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="legal/privacy"
          options={{
            headerShown: true,
            title: "Privacy Policy",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="legal/terms"
          options={{
            headerShown: true,
            title: "Terms of Service",
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.foreground,
            headerShadowVisible: false,
          }}
        />
      </Stack>
      <OperationsFloatingChatButton />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AppSessionProvider>
              <OperationsPinProvider>
                <RootNavigator />
              </OperationsPinProvider>
            </AppSessionProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
