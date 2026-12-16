import { Stack } from "expo-router";
import React from "react";
import { AuthBackgroundProvider } from "@/lib/auth-backgrounds";

export default function AuthGroupLayout() {
  return (
    <AuthBackgroundProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#0A0A0A" },
          animation: "fade",
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="verify" />
        <Stack.Screen name="suspended" />
      </Stack>
    </AuthBackgroundProvider>
  );
}
