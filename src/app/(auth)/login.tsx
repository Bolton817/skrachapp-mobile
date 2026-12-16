import { useQuery } from "@tanstack/react-query";
import { Link, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Mail } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Input } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import {
  buildVerifyRouteParams,
  clearPendingOtp,
  loadPendingOtp,
  savePendingOtp,
} from "@/lib/pending-otp-storage";
import { Radii } from "@/theme/tokens";
import type { MobileConfigDTO } from "@/types/api";

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ expired?: string }>();
  const { colors } = useAppTheme();
  const { refreshSession } = useAppSession();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | "apple" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (params.expired === "1") {
      setNotice("Your verification code expired. Please request a new one.");
    }
  }, [params.expired]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const restorePendingOtpIfValid = async () => {
        const pending = await loadPendingOtp();
        if (!active || !pending) return;

        setEmail(pending.email);
        router.replace({
          pathname: "/(auth)/verify",
          params: buildVerifyRouteParams(pending),
        });
      };

      void restorePendingOtpIfValid();

      const appStateSub = AppState.addEventListener("change", (nextState) => {
        if (nextState === "active") {
          void restorePendingOtpIfValid();
        }
      });

      return () => {
        active = false;
        appStateSub.remove();
      };
    }, [router])
  );

  const configQuery = useQuery({
    queryKey: ["mobile", "config"],
    queryFn: () => apiFetch<MobileConfigDTO>("/api/v1/mobile/config", { skipAuth: true }),
  });

  const handleEmailSubmit = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const check = await apiFetch<{ exists: boolean }>("/api/v1/auth/check-email", {
        method: "POST",
        body: { email: cleanEmail },
        skipAuth: true,
      });

      if (!check.exists) {
        setError("Email does not exist. Please check your address or sign up.");
        setLoading(false);
        return;
      }

      const { error: otpError } = await authClient.emailOtp.sendVerificationOtp({
        email: cleanEmail,
        type: "sign-in",
      });

      if (otpError) {
        setError(otpError.message || "Failed to send login code. Please try again.");
        setLoading(false);
        return;
      }

      const pending = await savePendingOtp({ email: cleanEmail });

      router.push({
        pathname: "/(auth)/verify",
        params: buildVerifyRouteParams(pending),
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not reach Skrach Art servers. Check your connection.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSocialSignIn = async (provider: "google" | "apple") => {
    setSocialLoading(provider);
    setError(null);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: "/(tabs)/home",
      });
      if (result?.error) {
        setError(result.error.message || `Failed to sign in with ${provider}.`);
      } else {
        await clearPendingOtp();
        await refreshSession();
      }
    } catch {
      setError(`Could not complete ${provider === "google" ? "Google" : "Apple"} sign-in.`);
    } finally {
      setSocialLoading(null);
    }
  };

  const showApple =
    Platform.OS === "ios" && (configQuery.data?.providers.apple ?? true);

  return (
    <AuthShell
      title="Welcome Back"
      subtitle="Log in to your Skrach Art account — synced across mobile and web."
      footer={
        <View style={styles.footerRow}>
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
            Don&apos;t have an account?{" "}
          </Text>
          <Link href="/(auth)/signup" asChild>
            <Pressable>
              <Text style={[styles.footerLink, { color: colors.primary }]}>Sign Up</Text>
            </Pressable>
          </Link>
        </View>
      }
    >
      <Input
        label="Email Address"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="go"
        onSubmitEditing={handleEmailSubmit}
        leftSlot={<Mail size={17} color={colors.mutedForeground} />}
      />

      {notice ? (
        <View style={[styles.errorBox, { backgroundColor: colors.muted }]}>
          <Text style={[styles.errorText, { color: colors.foreground }]}>{notice}</Text>
        </View>
      ) : null}

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.destructiveSoft }]}>
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
        </View>
      ) : null}

      <Button
        title="Continue with Email Code"
        variant="primary"
        size="lg"
        fullWidth
        loading={loading}
        onPress={handleEmailSubmit}
      />

      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>or</Text>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      </View>

      <Button
        title="Continue with Google"
        variant="outline"
        size="lg"
        fullWidth
        loading={socialLoading === "google"}
        disabled={Boolean(socialLoading) || loading}
        onPress={() => handleSocialSignIn("google")}
      />

      {showApple ? (
        <Button
          title="Continue with Apple"
          variant="outline"
          size="lg"
          fullWidth
          loading={socialLoading === "apple"}
          disabled={Boolean(socialLoading) || loading}
          onPress={() => handleSocialSignIn("apple")}
        />
      ) : null}

      <View style={styles.legalRow}>
        <Link href="/legal/terms" asChild>
          <Pressable>
            <Text style={[styles.legalLink, { color: colors.mutedForeground }]}>Terms</Text>
          </Pressable>
        </Link>
        <Text style={{ color: colors.mutedForeground }}>·</Text>
        <Link href="/legal/privacy" asChild>
          <Pressable>
            <Text style={[styles.legalLink, { color: colors.mutedForeground }]}>
              Privacy Policy
            </Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  errorBox: {
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  legalLink: {
    fontSize: 12,
    fontWeight: "500",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "700",
  },
});
