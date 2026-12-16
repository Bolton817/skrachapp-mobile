import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ImageSource } from "expo-image";
import React, { createContext, useContext, useEffect, useState } from "react";

export interface AuthBackgroundAsset {
  id: string;
  source: ImageSource;
}

export const AUTH_BACKGROUNDS: readonly AuthBackgroundAsset[] = [
  { id: "bg-1", source: require("../../assets/images/background/1.jpg") },
  { id: "bg-2", source: require("../../assets/images/background/2.jpg") },
  { id: "bg-3", source: require("../../assets/images/background/3.jpg") },
  { id: "bg-4", source: require("../../assets/images/background/4.jpg") },
  { id: "bg-5", source: require("../../assets/images/background/5.jpg") },
  { id: "bg-6", source: require("../../assets/images/background/6.jpg") },
] as const;

export const AUTH_LAST_BG_STORAGE_KEY = "skrachart_auth_last_bg";

/**
 * Selects a background from AUTH_BACKGROUNDS, always excluding the last shown
 * photo so consecutive sign-ins display a different image.
 */
export function pickNextAuthBackground(
  lastId: string | null,
  randomFn: () => number = Math.random
): AuthBackgroundAsset {
  const candidates = AUTH_BACKGROUNDS.filter((item) => item.id !== lastId);
  const pool = candidates.length > 0 ? candidates : [...AUTH_BACKGROUNDS];
  const index = Math.min(pool.length - 1, Math.floor(randomFn() * pool.length));
  return pool[index];
}

export async function resolveNextAuthBackground(): Promise<AuthBackgroundAsset> {
  let lastId: string | null = null;
  try {
    lastId = await AsyncStorage.getItem(AUTH_LAST_BG_STORAGE_KEY);
  } catch {
    lastId = null;
  }

  const next = pickNextAuthBackground(lastId);

  try {
    await AsyncStorage.setItem(AUTH_LAST_BG_STORAGE_KEY, next.id);
  } catch {
    // Non-fatal if storage is unavailable
  }

  return next;
}

const AuthBackgroundContext = createContext<AuthBackgroundAsset | null | undefined>(undefined);

/**
 * Picks a fresh, non-repeating background photo once per auth session mount
 * (matching webapp/src/app/auth/layout.tsx + auth-shell.tsx) and keeps it steady
 * across Login -> Verify -> Signup transitions.
 */
export function AuthBackgroundProvider({ children }: { children: React.ReactNode }) {
  const [background, setBackground] = useState<AuthBackgroundAsset | null>(null);

  useEffect(() => {
    let active = true;
    void resolveNextAuthBackground().then((picked) => {
      if (active) setBackground(picked);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthBackgroundContext.Provider value={background}>
      {children}
    </AuthBackgroundContext.Provider>
  );
}

export function useAuthBackground(): AuthBackgroundAsset | null {
  const ctx = useContext(AuthBackgroundContext);
  const [standaloneBg, setStandaloneBg] = useState<AuthBackgroundAsset | null>(null);

  useEffect(() => {
    if (ctx !== undefined) return;
    let active = true;
    void resolveNextAuthBackground().then((picked) => {
      if (active) setStandaloneBg(picked);
    });
    return () => {
      active = false;
    };
  }, [ctx]);

  return ctx !== undefined ? ctx : standaloneBg;
}
