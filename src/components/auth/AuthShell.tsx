import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Moon, Sun } from "lucide-react-native";
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAppTheme } from "@/context/theme-context";
import { useAuthBackground } from "@/lib/auth-backgrounds";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";

export interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Glassmorphic authentication shell mirroring webapp/src/components/auth/auth-shell.tsx
 * with a rotating full-bleed background image from assets/images/background (1.jpg–6.jpg).
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const background = useAuthBackground();

  return (
    <View style={styles.root}>
      {/* Full-bleed Rotating Artwork Background */}
      <View pointerEvents="none" style={styles.bgContainer}>
        {background ? (
          <Image
            source={background.source}
            contentFit="cover"
            contentPosition="center"
            transition={550}
            style={styles.bgImage}
            accessibilityLabel="Skrach Art creative studio backdrop"
          />
        ) : null}

        {/* Atmospheric Scrim + Vignette matching webapp */}
        <LinearGradient
          colors={
            isDark
              ? ["rgba(0, 0, 0, 0.65)", "rgba(0, 0, 0, 0.50)", "rgba(0, 0, 0, 0.80)"]
              : ["rgba(0, 0, 0, 0.45)", "rgba(0, 0, 0, 0.30)", "rgba(0, 0, 0, 0.65)"]
          }
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Top-Right Theme Toggle matching webapp */}
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          toggleTheme();
        }}
        accessibilityRole="button"
        accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
        style={[
          styles.themeToggle,
          {
            top: Math.max(16, insets.top + 10),
            backgroundColor: isDark
              ? "rgba(0, 0, 0, 0.52)"
              : "rgba(255, 255, 255, 0.72)",
            borderColor: isDark
              ? "rgba(255, 255, 255, 0.22)"
              : "rgba(255, 255, 255, 0.5)",
          },
        ]}
      >
        {isDark ? (
          <Sun size={18} color="#FFFFFF" />
        ) : (
          <Moon size={18} color={BrandColors.pitchDark} />
        )}
      </Pressable>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(Spacing["2xl"] + 24, insets.top + 54),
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
                  ? "rgba(10, 10, 10, 0.58)"
                  : "rgba(255, 255, 255, 0.76)",
                borderColor: isDark
                  ? "rgba(255, 255, 255, 0.16)"
                  : "rgba(255, 255, 255, 0.5)",
              },
              Platform.OS === "web"
                ? ({
                    backdropFilter: "blur(24px) saturate(150%)",
                    WebkitBackdropFilter: "blur(24px) saturate(150%)",
                  } as unknown as object)
                : null,
            ]}
          >
            {Platform.OS !== "web" ? (
              <BlurView
                intensity={isDark ? 45 : 65}
                tint={isDark ? "dark" : "light"}
                style={[StyleSheet.absoluteFill, styles.blurClip]}
              />
            ) : null}

            <View style={styles.logoWrap}>
              <BrandLogo width={164} height={48} />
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

          {footer ? (
            <View
              style={[
                styles.footerPill,
                {
                  backgroundColor: isDark
                    ? "rgba(10, 10, 10, 0.62)"
                    : "rgba(255, 255, 255, 0.82)",
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.16)"
                    : "rgba(255, 255, 255, 0.5)",
                },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0A0A0A",
  },
  flex: {
    flex: 1,
  },
  bgContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    backgroundColor: "#0A0A0A",
  },
  bgImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    transform: [{ scale: 1.02 }],
  },
  themeToggle: {
    position: "absolute",
    right: 18,
    zIndex: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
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
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.42,
    shadowRadius: 32,
    elevation: 10,
  },
  blurClip: {
    borderRadius: Radii["2xl"],
  },
  logoWrap: {
    alignItems: "center",
    marginBottom: 14,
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
  footerPill: {
    marginTop: 16,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
});
