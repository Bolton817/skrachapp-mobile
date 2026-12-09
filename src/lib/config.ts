import Constants from "expo-constants";

const DEFAULT_API_URL = "https://app-skrachart.netlify.app";

function normalizeBaseUrl(raw?: string | null): string {
  const value = (raw || "").trim();
  if (!value) return DEFAULT_API_URL;
  return value.replace(/\/+$/, "");
}

const extraConfig = (Constants.expoConfig?.extra ?? {}) as {
  apiUrl?: string;
};

export const APP_CONFIG = {
  apiBaseUrl: normalizeBaseUrl(
    process.env.EXPO_PUBLIC_API_URL || extraConfig.apiUrl || DEFAULT_API_URL
  ),
  scheme: "skrachart",
  storagePrefix: "skrachart",
  appVersion: Constants.expoConfig?.version || "1.0.0",
} as const;
