import { Redirect } from "expo-router";
import React from "react";

export default function LegacyModerationRedirect() {
  return <Redirect href="/ops/content" />;
}
