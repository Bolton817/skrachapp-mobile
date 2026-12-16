import { Image, type ImageStyle } from "expo-image";
import React from "react";
import { type StyleProp } from "react-native";
import { useAppTheme } from "@/context/theme-context";

const LOGO_BRIGHT_BG = require("@/assets/images/logo_bright_bg.png");
const LOGO_DARK_BG = require("@/assets/images/logo_dark_bg.png");

export interface BrandLogoProps {
  width?: number;
  height?: number;
  forceVariant?: "bright" | "dark";
  style?: StyleProp<ImageStyle>;
}

/**
 * Renders logo_bright_bg.png in bright/light mode and logo_dark_bg.png in dark mode.
 */
export function BrandLogo({
  width = 140,
  height = 40,
  forceVariant,
  style,
}: BrandLogoProps) {
  const { isDark } = useAppTheme();
  const useDarkLogo = forceVariant ? forceVariant === "dark" : isDark;

  return (
    <Image
      source={useDarkLogo ? LOGO_DARK_BG : LOGO_BRIGHT_BG}
      style={[{ width, height }, style]}
      contentFit="contain"
    />
  );
}
