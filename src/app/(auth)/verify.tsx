import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, ClipboardPaste } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import {
  clearPendingOtp,
  loadPendingOtp,
  PENDING_OTP_TTL_MS,
  savePendingOtp,
} from "@/lib/pending-otp-storage";
import { Radii } from "@/theme/tokens";

const OTP_LENGTH = 6;

function extractSixDigitCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const standaloneMatch = trimmed.match(/(?:^|\D)(\d{6})(?:\D|$)/);
  if (standaloneMatch?.[1]) {
    return standaloneMatch[1];
  }

  const digitsOnly = trimmed.replace(/\D/g, "");
  if (digitsOnly.length === OTP_LENGTH) {
    return digitsOnly;
  }

  return null;
}

function sanitizeOtpInput(raw: string): string {
  if (raw.length > OTP_LENGTH) {
    const extracted = extractSixDigitCode(raw);
    if (extracted) return extracted;
  }
  return raw.replace(/\D/g, "").slice(0, OTP_LENGTH);
}

export default function VerifyOtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    name?: string;
    newsletter?: string;
  }>();

  const paramEmail = typeof params.email === "string" ? params.email.trim().toLowerCase() : "";
  const paramName = typeof params.name === "string" ? params.name.trim() : "";
  const paramNewsletter = params.newsletter === "true";

  const { colors } = useAppTheme();
  const { refreshSession } = useAppSession();

  const [email, setEmail] = useState(paramEmail);
  const [signupName, setSignupName] = useState(paramName);
  const [subscribeNewsletter, setSubscribeNewsletter] = useState(paramNewsletter);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [hydrating, setHydrating] = useState(true);

  const [otp, setOtp] = useState("");
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const submittingRef = useRef(false);
  const lastAutoSubmittedRef = useRef<string | null>(null);

  // Restore persisted pending OTP state on mount (supports background kills & relaunches)
  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      const stored = await loadPendingOtp();
      if (!active) return;

      if (stored) {
        if (!paramEmail) {
          setEmail(stored.email);
          setSignupName(stored.name ?? "");
          setSubscribeNewsletter(Boolean(stored.newsletter));
          setExpiresAt(stored.expiresAt);
        } else if (stored.email === paramEmail) {
          setEmail(paramEmail);
          setSignupName(paramName || stored.name || "");
          setSubscribeNewsletter(paramNewsletter || Boolean(stored.newsletter));
          setExpiresAt(stored.expiresAt);
        } else {
          // Route params specify a newer email; persist it as the active pending OTP
          const fresh = await savePendingOtp({
            email: paramEmail,
            name: paramName || undefined,
            newsletter: paramNewsletter,
          });
          if (!active) return;
          setEmail(fresh.email);
          setSignupName(fresh.name ?? "");
          setSubscribeNewsletter(Boolean(fresh.newsletter));
          setExpiresAt(fresh.expiresAt);
        }
      } else if (paramEmail) {
        const fresh = await savePendingOtp({
          email: paramEmail,
          name: paramName || undefined,
          newsletter: paramNewsletter,
        });
        if (!active) return;
        setEmail(fresh.email);
        setSignupName(fresh.name ?? "");
        setSubscribeNewsletter(Boolean(fresh.newsletter));
        setExpiresAt(fresh.expiresAt);
      } else {
        setEmail("");
        setExpiresAt(null);
      }

      setHydrating(false);
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [paramEmail, paramName, paramNewsletter]);

  const handleExpired = useCallback(async () => {
    await clearPendingOtp();
    router.replace({
      pathname: "/(auth)/login",
      params: { expired: "1" },
    });
  }, [router]);

  // Enforce the 5-minute TTL both while active and upon returning from background
  useEffect(() => {
    if (!expiresAt) return;

    const remainingMs = expiresAt - Date.now();
    if (remainingMs <= 0) {
      void handleExpired();
      return;
    }

    const timer = setTimeout(() => {
      void handleExpired();
    }, remainingMs);

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && Date.now() >= expiresAt) {
        void handleExpired();
      }
    });

    return () => {
      clearTimeout(timer);
      appStateSub.remove();
    };
  }, [expiresAt, handleExpired]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = useCallback(
    async (codeOverride?: string) => {
      if (submittingRef.current || !email) return;

      const cleanOtp = (codeOverride ?? otp).replace(/\D/g, "").slice(0, OTP_LENGTH);
      if (cleanOtp.length !== OTP_LENGTH) {
        setError("Please enter the 6-digit verification code.");
        return;
      }

      submittingRef.current = true;
      setLoading(true);
      setError(null);
      setNotice(null);

      try {
        const { error: signInError } = await authClient.signIn.emailOtp({
          email,
          otp: cleanOtp,
        });

        if (signInError) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          setError(signInError.message || "Invalid or expired code. Please try again.");
          return;
        }

        await clearPendingOtp();

        if (signupName) {
          try {
            await authClient.updateUser({ name: signupName });
          } catch {
            // Non-fatal; user can edit name in Personal Information
          }
        }

        if (subscribeNewsletter) {
          apiFetch("/api/v1/marketing/newsletter", {
            method: "POST",
            body: { email },
          }).catch(() => {});
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        await refreshSession();
        router.replace("/(tabs)/home");
      } catch {
        setError("Verification failed. Please check your connection and try again.");
      } finally {
        submittingRef.current = false;
        setLoading(false);
      }
    },
    [email, otp, signupName, subscribeNewsletter, refreshSession, router]
  );

  const handleOtpChange = useCallback(
    (rawText: string) => {
      const clean = sanitizeOtpInput(rawText);
      setOtp(clean);
      setError(null);
      setNotice(null);

      if (clean.length < OTP_LENGTH) {
        lastAutoSubmittedRef.current = null;
        return;
      }

      if (clean.length === OTP_LENGTH && lastAutoSubmittedRef.current !== clean) {
        lastAutoSubmittedRef.current = clean;
        void handleVerify(clean);
      }
    },
    [handleVerify]
  );

  const handlePasteCode = useCallback(async () => {
    if (pasting || loading) return;
    setPasting(true);
    setError(null);
    setNotice(null);

    try {
      const clipboardText = await Clipboard.getStringAsync();
      const extracted = extractSixDigitCode(clipboardText ?? "");

      if (!extracted) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        setNotice("No 6-digit code found in your clipboard.");
        return;
      }

      Haptics.selectionAsync().catch(() => {});
      setOtp(extracted);
      lastAutoSubmittedRef.current = extracted;
      await handleVerify(extracted);
    } catch {
      setNotice("Could not read clipboard. Tap the code boxes to paste manually.");
    } finally {
      setPasting(false);
    }
  }, [pasting, loading, handleVerify]);

  const handleResend = async () => {
    if (cooldown > 0 || resending || !email) return;
    setResending(true);
    setError(null);
    setNotice(null);

    try {
      const { error: resendErr } = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "sign-in",
      });

      if (resendErr) {
        setError(resendErr.message || "Failed to resend code.");
      } else {
        const updated = await savePendingOtp({
          email,
          name: signupName || undefined,
          newsletter: subscribeNewsletter,
          ttlMs: PENDING_OTP_TTL_MS,
        });
        setExpiresAt(updated.expiresAt);
        lastAutoSubmittedRef.current = null;
        setOtp("");
        setNotice("A fresh 6-digit code has been sent to your inbox.");
        setCooldown(30);
      }
    } catch {
      setError("Could not resend verification code.");
    } finally {
      setResending(false);
    }
  };

  const handleChangeEmail = async () => {
    await clearPendingOtp();
    router.replace("/(auth)/login");
  };

  if (hydrating) {
    return (
      <AuthShell title="Check Your Email" subtitle="Restoring your verification step...">
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      </AuthShell>
    );
  }

  if (!email) {
    return (
      <AuthShell title="Missing Email" subtitle="Please enter your email address first.">
        <Button
          title="Return to Login"
          variant="primary"
          fullWidth
          onPress={() => void handleChangeEmail()}
        />
      </AuthShell>
    );
  }

  const digits = Array.from({ length: OTP_LENGTH }, (_, idx) => otp[idx] ?? "");
  const activeBoxIndex = Math.min(otp.length, OTP_LENGTH - 1);

  return (
    <AuthShell
      title="Check Your Email"
      subtitle={`Enter the 6-digit verification code sent to ${email}`}
      footer={
        <Pressable onPress={() => void handleChangeEmail()} style={styles.backRow}>
          <ArrowLeft size={15} color={colors.mutedForeground} />
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>
            Use a different email
          </Text>
        </Pressable>
      }
    >
      {/* 6-digit split visual boxes backed by a single native autofill-compatible TextInput */}
      <Pressable
        onPress={() => inputRef.current?.focus()}
        style={styles.otpWrapper}
        accessible={false}
      >
        <View style={styles.otpBoxesRow} pointerEvents="none">
          {digits.map((digit, index) => {
            const isCurrent = isInputFocused && index === activeBoxIndex;
            const isFilled = Boolean(digit);

            return (
              <View
                key={index}
                style={[
                  styles.otpBox,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: isCurrent || isFilled ? colors.primary : colors.input,
                    borderWidth: isCurrent ? 2 : 1.5,
                  },
                ]}
              >
                <Text style={[styles.otpDigitText, { color: colors.foreground }]}>
                  {digit || (isCurrent ? "" : "•")}
                </Text>
              </View>
            );
          })}
        </View>

        <TextInput
          ref={inputRef}
          value={otp}
          onChangeText={handleOtpChange}
          onFocus={() => setIsInputFocused(true)}
          onBlur={() => setIsInputFocused(false)}
          keyboardType="number-pad"
          inputMode="numeric"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          importantForAutofill="yes"
          autoCorrect={false}
          autoCapitalize="none"
          caretHidden
          autoFocus
          accessibilityLabel="6-digit verification code"
          onSubmitEditing={() => void handleVerify()}
          style={styles.hiddenOtpInput}
        />
      </Pressable>

      <Pressable
        onPress={() => void handlePasteCode()}
        disabled={pasting || loading}
        style={[
          styles.pasteButton,
          {
            backgroundColor: colors.muted,
            borderColor: colors.border,
            opacity: pasting || loading ? 0.6 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Paste 6-digit verification code from clipboard"
      >
        <ClipboardPaste size={15} color={colors.primary} />
        <Text style={[styles.pasteButtonText, { color: colors.foreground }]}>
          {pasting ? "Reading clipboard..." : "Paste Code"}
        </Text>
      </Pressable>

      {error ? (
        <View style={[styles.banner, { backgroundColor: colors.destructiveSoft }]}>
          <Text style={[styles.bannerText, { color: colors.destructive }]}>{error}</Text>
        </View>
      ) : null}

      {notice ? (
        <View style={[styles.banner, { backgroundColor: colors.successSoft }]}>
          <Text style={[styles.bannerText, { color: colors.success }]}>{notice}</Text>
        </View>
      ) : null}

      <Button
        title="Verify & Continue"
        variant="primary"
        size="lg"
        fullWidth
        loading={loading}
        disabled={otp.length !== OTP_LENGTH}
        onPress={() => void handleVerify()}
      />

      <Pressable
        onPress={handleResend}
        disabled={cooldown > 0 || resending}
        style={styles.resendWrap}
      >
        <Text
          style={[
            styles.resendText,
            {
              color: cooldown > 0 ? colors.mutedForeground : colors.primary,
            },
          ]}
        >
          {resending
            ? "Sending new code..."
            : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : "Didn't receive a code? Resend"}
        </Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    paddingVertical: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  otpWrapper: {
    position: "relative",
    width: "100%",
  },
  otpBoxesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 58,
    borderRadius: Radii.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  otpDigitText: {
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
  },
  hiddenOtpInput: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.015,
    fontSize: 24,
    letterSpacing: 16,
    textAlign: "center",
  },
  pasteButton: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  pasteButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  banner: {
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  resendWrap: {
    alignItems: "center",
    paddingVertical: 4,
  },
  resendText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
});
