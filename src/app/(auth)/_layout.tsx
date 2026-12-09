import { Stack } from "expo-router";
import React from "react";
import { useAppTheme } from "@/context/theme-context";

export default function AuthGroupLayout() {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: "fade",
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="suspended" />
    </Stack>
  );
}
