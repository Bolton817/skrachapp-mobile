import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as LocalAuthentication from "expo-local-authentication";
import { Delete, Fingerprint, Lock, ShieldCheck } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Button, Card } from "@/components/ui";
import { useOperationsPin } from "@/context/operations-pin-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

interface PinStatusResponse {
  hasPin: boolean;
  role: string;
  pinResetRequested: boolean;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "DEL"] as const;

export function OperationsPinGuard({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  const { isUnlocked, biometricReady, unlock, markBiometricEnrolled } = useOperationsPin();

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hardwareBiometrics, setHardwareBiometrics] = useState(false);

  const shakeX = useSharedValue(0);

  const statusQuery = useQuery({
    queryKey: ["operations", "pin-status"],
    queryFn: () => apiFetch<PinStatusResponse>("/api/v1/operations/pin/status"),
    enabled: !isUnlocked,
  });

  useEffect(() => {
    Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ])
      .then(([hasHw, enrolled]) => setHardwareBiometrics(Boolean(hasHw && enrolled)))
      .catch(() => setHardwareBiometrics(false));
  }, []);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const triggerShake = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    shakeX.value = withSequence(
      withTiming(-10, { duration: 55 }),
      withTiming(10, { duration: 55 }),
      withTiming(-8, { duration: 55 }),
      withTiming(8, { duration: 55 }),
      withTiming(0, { duration: 55 })
    );
  };

  if (isUnlocked) {
    return <>{children}</>;
  }

  const hasPin = statusQuery.data?.hasPin ?? true;

  const submitPin = async (entered: string) => {
    setSubmitting(true);
    setError(null);
    try {
      if (!hasPin) {
        if (confirmPin === null) {
          setConfirmPin(entered);
          setPin("");
          setSubmitting(false);
          return;
        }
        if (confirmPin !== entered) {
          triggerShake();
          setError("PINs do not match. Try again.");
          setConfirmPin(null);
          setPin("");
          setSubmitting(false);
          return;
        }

        await apiFetch("/api/v1/operations/pin/set", {
          method: "POST",
          body: { pin: entered },
        });
      } else {
        await apiFetch("/api/v1/operations/pin/verify", {
          method: "POST",
          body: { pin: entered },
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await markBiometricEnrolled();
      setPin("");
      setConfirmPin(null);
      unlock();
    } catch (err) {
      triggerShake();
      setPin("");
      setError(err instanceof ApiError ? err.message : "Incorrect PIN. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (key: string) => {
    if (submitting) return;
    if (key === "DEL") {
      setPin((prev) => prev.slice(0, -1));
      setError(null);
      return;
    }
    if (!key || pin.length >= 4) return;
    Haptics.selectionAsync().catch(() => {});
    const next = `${pin}${key}`;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBiometricUnlock = async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Skrach Art Operations",
      fallbackLabel: "Use 4-Digit PIN",
    });
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      unlock();
    }
  };

  const handleForgotPin = async () => {
    try {
      await apiFetch("/api/v1/operations/pin/forgot", { method: "POST" });
      Alert.alert(
        "Reset Requested",
        "Your Operations PIN reset request has been logged for administrator review."
      );
    } catch (err) {
      Alert.alert("Notice", err instanceof ApiError ? err.message : "Could not request reset.");
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Animated.View style={[styles.cardWrap, shakeStyle]}>
        <Card style={styles.card}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
            {hasPin ? (
              <Lock size={26} color={colors.primary} />
            ) : (
              <ShieldCheck size={26} color={colors.secondary} />
            )}
          </View>

          <Text style={[styles.title, { color: colors.foreground }]}>
            {!hasPin
              ? confirmPin
                ? "Confirm Operations PIN"
                : "Set 4-Digit Operations PIN"
              : "Operations Security Lock"}
          </Text>

          <Text style={[styles.sub, { color: colors.mutedForeground }]}>
            {!hasPin
              ? "Create a 4-digit PIN to protect staff tasks, chat, and moderation."
              : "Enter your 4-digit Operations PIN to continue."}
          </Text>

          {/* 4 PIN Dots */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((i) => {
              const filled = i < pin.length;
              return (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: error
                        ? colors.destructive
                        : filled
                          ? colors.primary
                          : "transparent",
                      borderColor: error
                        ? colors.destructive
                        : filled
                          ? colors.primary
                          : colors.input,
                    },
                  ]}
                />
              );
            })}
          </View>

          {submitting ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : error ? (
            <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
          ) : (
            <View style={{ height: 18 }} />
          )}

          {/* Numeric Keypad */}
          <View style={styles.keypad}>
            {DIGITS.map((digit, idx) => {
              if (!digit) return <View key={`blank-${idx}`} style={styles.keySpacer} />;
              const isDel = digit === "DEL";
              return (
                <Pressable
                  key={digit}
                  onPress={() => handleDigit(digit)}
                  style={({ pressed }) => [
                    styles.keyBtn,
                    {
                      backgroundColor: isDel ? "transparent" : colors.muted,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  {isDel ? (
                    <Delete size={22} color={colors.foreground} />
                  ) : (
                    <Text style={[styles.keyText, { color: colors.foreground }]}>{digit}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>

          {hasPin && biometricReady && hardwareBiometrics ? (
            <Button
              title="Unlock with FaceID / Biometrics"
              variant="secondary"
              size="md"
              fullWidth
              onPress={() => void handleBiometricUnlock()}
              leftIcon={<Fingerprint size={17} color="#FFFFFF" />}
              style={{ marginTop: 8 }}
            />
          ) : null}

          {hasPin ? (
            <Pressable onPress={() => void handleForgotPin()} style={{ paddingTop: 6 }}>
              <Text style={[styles.forgotText, { color: colors.primary }]}>
                Forgot Operations PIN?
              </Text>
            </Pressable>
          ) : null}
        </Card>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
  },
  cardWrap: {
    width: "100%",
    maxWidth: 380,
    alignSelf: "center",
  },
  card: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 24,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
  },
  sub: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 16,
    marginVertical: 10,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  keypad: {
    width: "100%",
    maxWidth: 270,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginTop: 4,
  },
  keyBtn: {
    width: "30%",
    height: 56,
    borderRadius: Radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  keySpacer: {
    width: "30%",
    height: 56,
  },
  keyText: {
    fontSize: 22,
    fontWeight: "700",
  },
  forgotText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
