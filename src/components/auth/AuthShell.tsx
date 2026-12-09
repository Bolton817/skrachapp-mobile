import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "@/context/theme-context";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";

const logoSource = require("@/assets/images/skrachapp-logo.png");

export interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Glassmorphic authentication shell mirroring webapp/src/components/auth/auth-shell.tsx.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={
          isDark
            ? ["#0F0F0F", "#1D1310", "#0E1D1B"]
            : ["#FDFBF7", "#FCEAE4", "#E6F4F2"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient brand glow orbs */}
      <View
        pointerEvents="none"
        style={[
          styles.orbTop,
          {
            backgroundColor: isDark
              ? "rgba(224, 90, 54, 0.22)"
              : "rgba(224, 90, 54, 0.16)",
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.orbBottom,
          {
            backgroundColor: isDark
              ? "rgba(42, 157, 143, 0.20)"
              : "rgba(42, 157, 143, 0.14)",
          },
        ]}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(Spacing["2xl"], insets.top + 20),
              paddingBottom: Math.max(Spacing["2xl"], insets.bottom + 24),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: isDark
                  ? "rgba(26, 26, 26, 0.78)"
                  : "rgba(255, 255, 255, 0.84)",
                borderColor: isDark
                  ? "rgba(255, 255, 255, 0.12)"
                  : "rgba(0, 0, 0, 0.08)",
              },
            ]}
          >
            {Platform.OS !== "web" ? (
              <BlurView
                intensity={isDark ? 35 : 55}
                tint={isDark ? "dark" : "light"}
                style={[StyleSheet.absoluteFill, styles.blurClip]}
              />
            ) : null}

            <View style={styles.logoWrap}>
              <Image source={logoSource} style={styles.logo} contentFit="contain" />
            </View>

            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
              {subtitle ? (
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <View style={styles.body}>{children}</View>
          </View>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  orbTop: {
    position: "absolute",
    top: -80,
    right: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  orbBottom: {
    position: "absolute",
    bottom: -90,
    left: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    borderRadius: Radii["2xl"],
    borderWidth: 1,
    padding: Spacing.xl,
    overflow: "hidden",
    shadowColor: BrandColors.pitchDark,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 8,
  },
  blurClip: {
    borderRadius: Radii["2xl"],
    overflow: "hidden",
  },
  logoWrap: {
    alignItems: "center",
    marginBottom: 14,
  },
  logo: {
    width: 156,
    height: 44,
  },
  header: {
    alignItems: "center",
    marginBottom: 20,
    gap: 5,
  },
  title: {
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.3,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: "center",
  },
  body: {
    gap: 14,
  },
  footer: {
    marginTop: 18,
    alignItems: "center",
  },
});
