import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { APP_CONFIG } from "@/lib/config";

export const authClient = createAuthClient({
  baseURL: APP_CONFIG.apiBaseUrl,
  fetchOptions: Platform.OS === "web" ? { credentials: "include" } : undefined,
  plugins: [
    ...(Platform.OS !== "web"
      ? [
          expoClient({
            scheme: APP_CONFIG.scheme,
            storagePrefix: APP_CONFIG.storagePrefix,
            storage: SecureStore,
          }),
        ]
      : []),
    emailOTPClient(),
  ],
});
