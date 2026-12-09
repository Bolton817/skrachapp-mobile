import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import {
  DarkThemeColors,
  LightThemeColors,
  type ResolvedColorScheme,
  type SemanticThemeColors,
  type ThemeMode,
} from "@/theme/tokens";

const THEME_STORAGE_KEY = "skrachart:theme-mode";

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedScheme: ResolvedColorScheme;
  isDark: boolean;
  colors: SemanticThemeColors;
  setMode: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === "light" || stored === "dark" || stored === "system") {
          setModeState(stored);
        }
      })
      .catch(() => {
        // Ignore storage read errors and keep system default
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);

  const resolvedScheme: ResolvedColorScheme =
    mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedScheme === "dark" ? "light" : "dark";
    setMode(next);
  }, [resolvedScheme, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedScheme,
      isDark: resolvedScheme === "dark",
      colors: resolvedScheme === "dark" ? DarkThemeColors : LightThemeColors,
      setMode,
      toggleTheme,
    }),
    [mode, resolvedScheme, setMode, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useAppTheme must be used within a ThemeProvider");
  }
  return ctx;
}
