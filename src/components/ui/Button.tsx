import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useAppTheme } from "@/context/theme-context";
import { Radii } from "@/theme/tokens";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "mpesa";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<PressableProps, "style"> {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  fullWidth = false,
  onPress,
  style,
  textStyle,
  ...rest
}: ButtonProps) {
  const { colors } = useAppTheme();
  const isDisabled = Boolean(disabled || loading);

  const variantColors = {
    primary: { bg: colors.primary, fg: colors.primaryForeground, border: "transparent" },
    secondary: { bg: colors.secondary, fg: colors.secondaryForeground, border: "transparent" },
    outline: { bg: "transparent", fg: colors.foreground, border: colors.border },
    ghost: { bg: "transparent", fg: colors.foreground, border: "transparent" },
    destructive: { bg: colors.destructive, fg: colors.destructiveForeground, border: "transparent" },
    mpesa: { bg: colors.mpesa, fg: "#FFFFFF", border: "transparent" },
  }[variant];

  const sizeMetrics = {
    sm: { height: 36, px: 12, fontSize: 13 },
    md: { height: 44, px: 16, fontSize: 14 },
    lg: { height: 50, px: 20, fontSize: 15 },
  }[size];

  const handlePress: PressableProps["onPress"] = (event) => {
    if (isDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.(event);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        {
          height: sizeMetrics.height,
          paddingHorizontal: sizeMetrics.px,
          backgroundColor: variantColors.bg,
          borderColor: variantColors.border,
          borderWidth: variant === "outline" ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantColors.fg} />
      ) : (
        <View style={styles.content}>
          {leftIcon}
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              { color: variantColors.fg, fontSize: sizeMetrics.fontSize },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {rightIcon}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  fullWidth: {
    width: "100%",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  label: {
    fontWeight: "600",
    letterSpacing: 0.1,
  },
});
