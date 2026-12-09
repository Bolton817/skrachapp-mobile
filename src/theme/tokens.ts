export type ThemeMode = "light" | "dark" | "system";
export type ResolvedColorScheme = "light" | "dark";

/**
 * Exact Skrachart brand palette and semantic tokens mirrored from
 * webapp/COLORS.md and webapp/src/app/globals.css.
 */
export const BrandColors = {
  softCream: "#FDFBF7",
  deepCharcoal: "#1A1A1A",
  burntOrange: "#E05A36",
  burntOrangeSoft: "rgba(224, 90, 54, 0.14)",
  burntOrangeBorder: "rgba(224, 90, 54, 0.28)",
  sunsetLight: "#FF9A8B",
  mutedTeal: "#2A9D8F",
  mutedTealSoft: "rgba(42, 157, 143, 0.14)",
  pitchDark: "#0F0F0F",
  pureWhite: "#FFFFFF",
  gold: "#FFD700",
  goldDark: "#D4AF37",
  mpesaGreen: "#4AB83E",
  whatsappGreen: "#25D366",
  instagramPink: "#E1306C",
  infoBlue: "#007BFF",
  errorRed: "#DC2626",
  warningAmber: "#D97706",
} as const;

export interface SemanticThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardElevated: string;
  cardForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  input: string;
  inputBg: string;
  primary: string;
  primaryForeground: string;
  primarySoft: string;
  primaryBorder: string;
  secondary: string;
  secondaryForeground: string;
  secondarySoft: string;
  destructive: string;
  destructiveForeground: string;
  destructiveSoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  gold: string;
  mpesa: string;
  navIslandBg: string;
  navIslandBorder: string;
  topBarBg: string;
  overlay: string;
  skeleton: string;
}

export const LightThemeColors: SemanticThemeColors = {
  background: BrandColors.softCream,
  foreground: BrandColors.deepCharcoal,
  card: BrandColors.pureWhite,
  cardElevated: BrandColors.pureWhite,
  cardForeground: BrandColors.deepCharcoal,
  muted: "#F3F4F6",
  mutedForeground: "#6B7280",
  border: "#E5E7EB",
  input: "#CBD5E1",
  inputBg: "#F8F9FA",
  primary: BrandColors.burntOrange,
  primaryForeground: BrandColors.pureWhite,
  primarySoft: "rgba(224, 90, 54, 0.14)",
  primaryBorder: "rgba(224, 90, 54, 0.28)",
  secondary: BrandColors.mutedTeal,
  secondaryForeground: BrandColors.pureWhite,
  secondarySoft: "rgba(42, 157, 143, 0.14)",
  destructive: "#DC2626",
  destructiveForeground: BrandColors.pureWhite,
  destructiveSoft: "rgba(220, 38, 38, 0.12)",
  warning: "#D97706",
  warningSoft: "rgba(217, 119, 6, 0.14)",
  success: BrandColors.mutedTeal,
  successSoft: "rgba(42, 157, 143, 0.14)",
  gold: BrandColors.goldDark,
  mpesa: BrandColors.mpesaGreen,
  navIslandBg: "rgba(255, 255, 255, 0.90)",
  navIslandBorder: "rgba(229, 231, 235, 0.88)",
  topBarBg: "rgba(253, 251, 247, 0.92)",
  overlay: "rgba(0, 0, 0, 0.65)",
  skeleton: "#E5E7EB",
};

export const DarkThemeColors: SemanticThemeColors = {
  background: BrandColors.pitchDark,
  foreground: BrandColors.pureWhite,
  card: BrandColors.deepCharcoal,
  cardElevated: "#242424",
  cardForeground: BrandColors.pureWhite,
  muted: "#262626",
  mutedForeground: "#A3A3A3",
  border: "rgba(255, 255, 255, 0.10)",
  input: "rgba(255, 255, 255, 0.15)",
  inputBg: "#1F1F1F",
  primary: BrandColors.burntOrange,
  primaryForeground: BrandColors.pureWhite,
  primarySoft: "rgba(224, 90, 54, 0.20)",
  primaryBorder: "rgba(224, 90, 54, 0.38)",
  secondary: BrandColors.mutedTeal,
  secondaryForeground: BrandColors.pureWhite,
  secondarySoft: "rgba(42, 157, 143, 0.20)",
  destructive: "#EF4444",
  destructiveForeground: BrandColors.pureWhite,
  destructiveSoft: "rgba(239, 68, 68, 0.18)",
  warning: "#F59E0B",
  warningSoft: "rgba(245, 158, 11, 0.18)",
  success: BrandColors.mutedTeal,
  successSoft: "rgba(42, 157, 143, 0.20)",
  gold: BrandColors.gold,
  mpesa: BrandColors.mpesaGreen,
  navIslandBg: "rgba(26, 26, 26, 0.90)",
  navIslandBorder: "rgba(255, 255, 255, 0.12)",
  topBarBg: "rgba(15, 15, 15, 0.92)",
  overlay: "rgba(0, 0, 0, 0.78)",
  skeleton: "#2A2A2A",
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  /** Bottom padding so scroll content clears the floating BottomNav island */
  bottomNavClearance: 96,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  full: 9999,
} as const;

export const Typography = {
  xs: { fontSize: 11, lineHeight: 15 },
  sm: { fontSize: 13, lineHeight: 18 },
  base: { fontSize: 15, lineHeight: 22 },
  lg: { fontSize: 17, lineHeight: 24 },
  xl: { fontSize: 20, lineHeight: 27 },
  "2xl": { fontSize: 24, lineHeight: 31 },
  "3xl": { fontSize: 30, lineHeight: 36 },
} as const;
