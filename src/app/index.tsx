import { Redirect } from "expo-router";
import React from "react";
import { useAppSession } from "@/context/app-session-context";

export default function IndexScreen() {
  const { isAuthenticated, user } = useAppSession();

  if (isAuthenticated && user?.status === "SUSPENDED") {
    return <Redirect href="/(auth)/suspended" />;
  }

  return <Redirect href={isAuthenticated ? "/(tabs)/home" : "/(auth)/login"} />;
}
