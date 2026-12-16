import { Redirect } from "expo-router";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import {
  buildVerifyRouteParams,
  loadPendingOtp,
  type PendingOtpState,
} from "@/lib/pending-otp-storage";

export default function IndexScreen() {
  const { isAuthenticated, user } = useAppSession();
  const { colors } = useAppTheme();
  const [checkedPendingOtp, setCheckedPendingOtp] = useState(false);
  const [pendingOtp, setPendingOtp] = useState<PendingOtpState | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      setCheckedPendingOtp(true);
      return;
    }

    let active = true;
    void loadPendingOtp().then((stored) => {
      if (!active) return;
      setPendingOtp(stored);
      setCheckedPendingOtp(true);
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (isAuthenticated && user?.status === "SUSPENDED") {
    return <Redirect href="/(auth)/suspended" />;
  }

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/home" />;
  }

  if (!checkedPendingOtp) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  if (pendingOtp) {
    return (
      <Redirect
        href={{
          pathname: "/(auth)/verify",
          params: buildVerifyRouteParams(pendingOtp),
        }}
      />
    );
  }

  return <Redirect href="/(auth)/login" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
