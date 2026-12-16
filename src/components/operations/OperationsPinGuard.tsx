import * as Haptics from "expo-haptics";
import * as LocalAuthentication from "expo-local-authentication";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Delete,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Button, Card } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useOperationsPin } from "@/context/operations-pin-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

type GuardViewMode =
  | "ENTER_PIN"
  | "SET_PIN_STEP1"
  | "SET_PIN_STEP2"
  | "FORGOT_MANAGER"
  | "FORGOT_ADMIN_SEND"
  | "FORGOT_ADMIN_VERIFY";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "DEL"] as const;

export function OperationsPinGuard({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  const { role } = useAppSession();
  const {
    isUnlocked,
    isLoading,
    hasPin,
    pinResetRequested,
    biometricReady,
    unlock,
    refreshStatus,
    markBiometricEnrolled,
  } = useOperationsPin();

  const [mode, setMode] = useState<GuardViewMode>(
    hasPin === false ? "SET_PIN_STEP1" : "ENTER_PIN"
  );
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isErrorFlashing, setIsErrorFlashing] = useState(false);
  const [isGrantingAccess, setIsGrantingAccess] = useState(false);
  const [hardwareBiometrics, setHardwareBiometrics] = useState(false);

  const shakeX = useSharedValue(0);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (hasPin === false && mode === "ENTER_PIN") {
      setMode("SET_PIN_STEP1");
      setPin("");
      setFirstPin("");
    } else if (hasPin === true && mode === "SET_PIN_STEP1" && !successMsg) {
      setMode("ENTER_PIN");
      setPin("");
    }
  }, [hasPin, mode, successMsg]);

  useEffect(() => {
    Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ])
      .then(([hasHw, enrolled]) => setHardwareBiometrics(Boolean(hasHw && enrolled)))
      .catch(() => setHardwareBiometrics(false));

    return () => {
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const triggerErrorFeedback = (msg: string) => {
    setError(msg);
    setPin("");
    setIsErrorFlashing(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setIsErrorFlashing(false), 750);

    shakeX.value = withSequence(
      withTiming(-10, { duration: 55 }),
      withTiming(10, { duration: 60 }),
      withTiming(-8, { duration: 60 }),
      withTiming(8, { duration: 60 }),
      withTiming(-4, { duration: 55 }),
      withTiming(0, { duration: 55 })
    );
  };

  const grantAccessWithAnimation = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await markBiometricEnrolled();
    setPin("");
    setFirstPin("");
    setError(null);
    setIsGrantingAccess(true);

    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(() => {
      setIsGrantingAccess(false);
      unlock();
    }, 750);
  };

  if (isUnlocked) {
    return <>{children}</>;
  }

  if (isLoading && hasPin === null) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
          Verifying Operations security...
        </Text>
      </View>
    );
  }

  const submitPin = async (entered: string) => {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (mode === "SET_PIN_STEP1") {
        setFirstPin(entered);
        setPin("");
        setMode("SET_PIN_STEP2");
        setSubmitting(false);
        return;
      }

      if (mode === "SET_PIN_STEP2") {
        if (firstPin !== entered) {
          setFirstPin("");
          setMode("SET_PIN_STEP1");
          triggerErrorFeedback("PINs do not match. Please try again.");
          setSubmitting(false);
          return;
        }

        await apiFetch("/api/v1/operations/pin/set", {
          method: "POST",
          body: { pin: entered },
        });
        await refreshStatus();
        await grantAccessWithAnimation();
        return;
      }

      await apiFetch("/api/v1/operations/pin/verify", {
        method: "POST",
        body: { pin: entered },
      });
      await grantAccessWithAnimation();
    } catch (err) {
      triggerErrorFeedback(
        err instanceof ApiError ? err.message : "Incorrect PIN. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (key: string) => {
    if (submitting || isGrantingAccess) return;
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
      await grantAccessWithAnimation();
    }
  };

  const handleManagerForgotSubmit = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch<{ message?: string }>("/api/v1/operations/pin/forgot", {
        method: "POST",
      });
      setSuccessMsg(
        res.message ||
          "Your Operations PIN reset request has been sent to the Administrator."
      );
      await refreshStatus();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit reset request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSendOtp = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch<{ message?: string }>("/api/v1/operations/pin/admin-forgot", {
        method: "POST",
      });
      setSuccessMsg(
        res.message || "A 6-digit verification code has been sent to your admin email."
      );
      setOtp("");
      setMode("FORGOT_ADMIN_VERIFY");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminVerifyOtp = async () => {
    const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiFetch("/api/v1/operations/pin/admin-verify-otp", {
        method: "POST",
        body: { otp: cleanOtp },
      });
      setOtp("");
      setPin("");
      setFirstPin("");
      setSuccessMsg("Verified. Please enter a new 4-digit Operations PIN.");
      setMode("SET_PIN_STEP1");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invalid or expired code.");
    } finally {
      setSubmitting(false);
    }
  };

  const isKeypadMode =
    mode === "ENTER_PIN" || mode === "SET_PIN_STEP1" || mode === "SET_PIN_STEP2";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View style={[styles.cardWrap, shakeStyle]}>
        <Card
          style={[
            styles.card,
            isErrorFlashing && {
              borderColor: colors.destructive,
              borderWidth: 2,
            },
          ]}
        >
          {isGrantingAccess ? (
            <View style={styles.grantedWrap}>
              <View style={[styles.grantedCircle, { backgroundColor: colors.successSoft }]}>
                <CheckCircle2 size={38} color={colors.success} />
              </View>
              <Text style={[styles.grantedTitle, { color: colors.success }]}>
                Access Granted
              </Text>
              <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                Opening Operations Hub...
              </Text>
            </View>
          ) : isKeypadMode ? (
            <>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
                {mode === "ENTER_PIN" ? (
                  <Lock size={25} color={colors.primary} />
                ) : (
                  <ShieldCheck size={25} color={colors.secondary} />
                )}
              </View>

              <Text style={[styles.title, { color: colors.foreground }]}>
                {mode === "SET_PIN_STEP1"
                  ? "Set 4-Digit Operations PIN"
                  : mode === "SET_PIN_STEP2"
                    ? "Confirm Operations PIN"
                    : "Operations Security Lock"}
              </Text>

              <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                {mode === "SET_PIN_STEP1"
                  ? "Create a 4-digit PIN to protect operational modules and Management Chat."
                  : mode === "SET_PIN_STEP2"
                    ? "Re-enter your 4-digit PIN to confirm."
                    : "Enter your 4-digit Operations PIN to continue."}
              </Text>

              {pinResetRequested && mode === "ENTER_PIN" ? (
                <View style={[styles.noticeBanner, { backgroundColor: colors.warningSoft }]}>
                  <AlertTriangle size={14} color={colors.warning} />
                  <Text style={[styles.noticeText, { color: colors.warning }]}>
                    PIN reset requested — awaiting Administrator reset.
                  </Text>
                </View>
              ) : null}

              {successMsg ? (
                <View style={[styles.noticeBanner, { backgroundColor: colors.successSoft }]}>
                  <CheckCircle2 size={14} color={colors.success} />
                  <Text style={[styles.noticeText, { color: colors.success }]}>{successMsg}</Text>
                </View>
              ) : null}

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
                          backgroundColor: isErrorFlashing
                            ? colors.destructive
                            : filled
                              ? colors.primary
                              : "transparent",
                          borderColor: isErrorFlashing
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
                        <Text style={[styles.keyText, { color: colors.foreground }]}>
                          {digit}
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {mode === "ENTER_PIN" && biometricReady && hardwareBiometrics ? (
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

              {mode === "ENTER_PIN" ? (
                <Pressable
                  onPress={() => {
                    setError(null);
                    setSuccessMsg(null);
                    setMode(role === "ADMIN" ? "FORGOT_ADMIN_SEND" : "FORGOT_MANAGER");
                  }}
                  style={{ paddingTop: 6 }}
                >
                  <Text style={[styles.forgotText, { color: colors.primary }]}>
                    Forgot Operations PIN?
                  </Text>
                </Pressable>
              ) : mode === "SET_PIN_STEP2" ? (
                <Pressable
                  onPress={() => {
                    setFirstPin("");
                    setPin("");
                    setError(null);
                    setMode("SET_PIN_STEP1");
                  }}
                  style={styles.backLink}
                >
                  <ArrowLeft size={14} color={colors.mutedForeground} />
                  <Text style={[styles.backLinkText, { color: colors.mutedForeground }]}>
                    Start over
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : mode === "FORGOT_MANAGER" ? (
            <>
              <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
                <KeyRound size={24} color={colors.warning} />
              </View>
              <Text style={[styles.title, { color: colors.foreground }]}>
                Request PIN Reset
              </Text>
              <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                Notify the Administrator to clear your Operations PIN. Once cleared, you will be
                prompted to create a new 4-digit PIN.
              </Text>

              {error ? (
                <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
              ) : null}
              {successMsg ? (
                <View style={[styles.noticeBanner, { backgroundColor: colors.successSoft }]}>
                  <CheckCircle2 size={14} color={colors.success} />
                  <Text style={[styles.noticeText, { color: colors.success }]}>{successMsg}</Text>
                </View>
              ) : null}

              <Button
                title={pinResetRequested ? "Reset Already Requested" : "Notify Administrator"}
                variant="primary"
                size="md"
                fullWidth
                loading={submitting}
                disabled={pinResetRequested || submitting}
                onPress={() => void handleManagerForgotSubmit()}
                leftIcon={<Send size={15} color="#FFFFFF" />}
              />

              <Pressable
                onPress={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setMode("ENTER_PIN");
                }}
                style={styles.backLink}
              >
                <ArrowLeft size={14} color={colors.mutedForeground} />
                <Text style={[styles.backLinkText, { color: colors.mutedForeground }]}>
                  Back to PIN Entry
                </Text>
              </Pressable>
            </>
          ) : mode === "FORGOT_ADMIN_SEND" ? (
            <>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
                <Mail size={24} color={colors.primary} />
              </View>
              <Text style={[styles.title, { color: colors.foreground }]}>
                Admin PIN Self-Reset
              </Text>
              <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                We will send a 6-digit verification code to your administrator email address so you
                can configure a new Operations PIN.
              </Text>

              {error ? (
                <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
              ) : null}

              <Button
                title="Send 6-Digit Reset Code"
                variant="primary"
                size="md"
                fullWidth
                loading={submitting}
                onPress={() => void handleAdminSendOtp()}
                leftIcon={<Mail size={15} color="#FFFFFF" />}
              />

              <Pressable
                onPress={() => {
                  setError(null);
                  setMode("ENTER_PIN");
                }}
                style={styles.backLink}
              >
                <ArrowLeft size={14} color={colors.mutedForeground} />
                <Text style={[styles.backLinkText, { color: colors.mutedForeground }]}>
                  Back to PIN Entry
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
                <KeyRound size={24} color={colors.primary} />
              </View>
              <Text style={[styles.title, { color: colors.foreground }]}>
                Enter Reset Code
              </Text>
              <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                Enter the 6-digit verification code sent to your administrator email.
              </Text>

              {successMsg ? (
                <View style={[styles.noticeBanner, { backgroundColor: colors.successSoft }]}>
                  <CheckCircle2 size={14} color={colors.success} />
                  <Text style={[styles.noticeText, { color: colors.success }]}>{successMsg}</Text>
                </View>
              ) : null}

              <TextInput
                value={otp}
                onChangeText={(t) => {
                  setOtp(t.replace(/\D/g, "").slice(0, 6));
                  setError(null);
                }}
                placeholder="000000"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
                style={[
                  styles.otpInput,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.input,
                    color: colors.foreground,
                  },
                ]}
              />

              {error ? (
                <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
              ) : null}

              <Button
                title="Verify Code"
                variant="primary"
                size="md"
                fullWidth
                loading={submitting}
                disabled={otp.length !== 6}
                onPress={() => void handleAdminVerifyOtp()}
              />

              <Pressable
                onPress={() => void handleAdminSendOtp()}
                disabled={submitting}
                style={{ paddingVertical: 4 }}
              >
                <Text style={[styles.forgotText, { color: colors.primary }]}>Resend Code</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setError(null);
                  setMode("ENTER_PIN");
                }}
                style={styles.backLink}
              >
                <ArrowLeft size={14} color={colors.mutedForeground} />
                <Text style={[styles.backLinkText, { color: colors.mutedForeground }]}>
                  Back to PIN Entry
                </Text>
              </Pressable>
            </>
          )}
        </Card>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: "600",
  },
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
  grantedWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 36,
    gap: 10,
  },
  grantedCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  grantedTitle: {
    fontSize: 20,
    fontWeight: "800",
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
  noticeBanner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.md,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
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
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingTop: 6,
  },
  backLinkText: {
    fontSize: 13,
    fontWeight: "600",
  },
  otpInput: {
    width: "100%",
    height: 52,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 10,
    textAlign: "center",
    paddingHorizontal: 14,
  },
});
