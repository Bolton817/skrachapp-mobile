import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { Radii } from "@/theme/tokens";

export default function VerifyOtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    name?: string;
    newsletter?: string;
  }>();

  const email = typeof params.email === "string" ? params.email.trim() : "";
  const signupName = typeof params.name === "string" ? params.name.trim() : "";
  const subscribeNewsletter = params.newsletter === "true";

  const { colors } = useAppTheme();
  const { refreshSession } = useAppSession();

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!email) {
    return (
      <AuthShell title="Missing Email" subtitle="Please enter your email address first.">
        <Button
          title="Return to Login"
          variant="primary"
          fullWidth
          onPress={() => router.replace("/(auth)/login")}
        />
      </AuthShell>
    );
  }

  const handleVerify = async () => {
    const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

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
        setLoading(false);
        return;
      }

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
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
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
        setNotice("A fresh 6-digit code has been sent to your inbox.");
        setCooldown(30);
      }
    } catch {
      setError("Could not resend verification code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title="Check Your Email"
      subtitle={`Enter the 6-digit verification code sent to ${email}`}
      footer={
        <Pressable
          onPress={() => router.back()}
          style={styles.backRow}
        >
          <ArrowLeft size={15} color={colors.mutedForeground} />
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>
            Use a different email
          </Text>
        </Pressable>
      }
    >
      <TextInput
        value={otp}
        onChangeText={(text) => setOtp(text.replace(/\D/g, "").slice(0, 6))}
        placeholder="000000"
        placeholderTextColor={colors.mutedForeground}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        onSubmitEditing={handleVerify}
        style={[
          styles.otpInput,
          {
            backgroundColor: colors.inputBg,
            borderColor: otp.length === 6 ? colors.primary : colors.input,
            color: colors.foreground,
          },
        ]}
      />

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
        disabled={otp.length !== 6}
        onPress={handleVerify}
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
  otpInput: {
    height: 60,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 12,
    textAlign: "center",
    paddingHorizontal: 14,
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
