import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useAppTheme } from "@/context/theme-context";
import { Radii } from "@/theme/tokens";

export type BadgeVariant =
  | "default"
  | "primary"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "destructive"
  | "gold";

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
}

export function Badge({ label, variant = "default", style }: BadgeProps) {
  const { colors } = useAppTheme();

  const palette = {
    default: { bg: colors.muted, fg: colors.foreground, border: "transparent" },
    primary: { bg: colors.primarySoft, fg: colors.primary, border: colors.primaryBorder },
    secondary: { bg: colors.secondarySoft, fg: colors.secondary, border: "transparent" },
    outline: { bg: "transparent", fg: colors.mutedForeground, border: colors.border },
    success: { bg: colors.successSoft, fg: colors.success, border: "transparent" },
    warning: { bg: colors.warningSoft, fg: colors.warning, border: "transparent" },
    destructive: { bg: colors.destructiveSoft, fg: colors.destructive, border: "transparent" },
    gold: { bg: "rgba(212, 175, 55, 0.16)", fg: colors.gold, border: "rgba(212, 175, 55, 0.35)" },
  }[variant];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: palette.border === "transparent" ? 0 : 1,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});
