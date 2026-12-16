import { useQuery } from "@tanstack/react-query";
import { Link, useRouter } from "expo-router";
import { Check, Mail, User as UserIcon } from "lucide-react-native";
import React, { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Input } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import {
  buildVerifyRouteParams,
  clearPendingOtp,
  savePendingOtp,
} from "@/lib/pending-otp-storage";
import { Radii } from "@/theme/tokens";
import type { MobileConfigDTO } from "@/types/api";

export default function SignupScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { refreshSession } = useAppSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [newsletter, setNewsletter] = useState(true);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | "apple" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const configQuery = useQuery({
    queryKey: ["mobile", "config"],
    queryFn: () => apiFetch<MobileConfigDTO>("/api/v1/mobile/config", { skipAuth: true }),
  });

  const handleSubmit = async () => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const check = await apiFetch<{ exists: boolean }>("/api/v1/auth/check-email", {
        method: "POST",
        body: { email: cleanEmail },
        skipAuth: true,
      });

      if (check.exists) {
        setError("Email already registered. Please log in instead.");
        setLoading(false);
        return;
      }

      const { error: otpError } = await authClient.emailOtp.sendVerificationOtp({
        email: cleanEmail,
        type: "sign-in",
      });

      if (otpError) {
        setError(otpError.message || "Failed to send verification code.");
        setLoading(false);
        return;
      }

      const pending = await savePendingOtp({
        email: cleanEmail,
        name: cleanName,
        newsletter,
      });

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

  const handleSocial = async (provider: "google" | "apple") => {
    setSocialLoading(provider);
    setError(null);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: "/(tabs)/home",
      });
      if (result?.error) {
        setError(result.error.message || `Failed to sign up with ${provider}.`);
      } else {
        await clearPendingOtp();
        await refreshSession();
      }
    } catch {
      setError(`Could not complete ${provider === "google" ? "Google" : "Apple"} sign-up.`);
    } finally {
      setSocialLoading(null);
    }
  };

  const showApple =
    Platform.OS === "ios" && (configQuery.data?.providers.apple ?? true);

  return (
    <AuthShell
      title="Create an Account"
      subtitle="Join Skrach Art and elevate your creativity."
      footer={
        <View style={styles.footerRow}>
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
            Already have an account?{" "}
          </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text style={[styles.footerLink, { color: colors.primary }]}>Log In</Text>
            </Pressable>
          </Link>
        </View>
      }
    >
      <Input
        label="Full Name"
        value={name}
        onChangeText={setName}
        placeholder="Jane Doe"
        autoCapitalize="words"
        autoComplete="name"
        leftSlot={<UserIcon size={17} color={colors.mutedForeground} />}
      />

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
        onSubmitEditing={handleSubmit}
        leftSlot={<Mail size={17} color={colors.mutedForeground} />}
      />

      <Pressable
        onPress={() => setNewsletter((prev) => !prev)}
        style={styles.checkboxRow}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: newsletter }}
      >
        <View
          style={[
            styles.checkbox,
            {
              backgroundColor: newsletter ? colors.primary : "transparent",
              borderColor: newsletter ? colors.primary : colors.input,
            },
          ]}
        >
          {newsletter ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
        <Text style={[styles.checkboxLabel, { color: colors.mutedForeground }]}>
          Send me exhibitions, workshops, and featured artist updates
        </Text>
      </Pressable>

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.destructiveSoft }]}>
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
        </View>
      ) : null}

      <Button
        title="Send Verification Code"
        variant="primary"
        size="lg"
        fullWidth
        loading={loading}
        onPress={handleSubmit}
      />

      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>or</Text>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      </View>

      <Button
        title="Sign Up with Google"
        variant="outline"
        size="lg"
        fullWidth
        loading={socialLoading === "google"}
        disabled={Boolean(socialLoading) || loading}
        onPress={() => handleSocial("google")}
      />

      {showApple ? (
        <Button
          title="Sign Up with Apple"
          variant="outline"
          size="lg"
          fullWidth
          loading={socialLoading === "apple"}
          disabled={Boolean(socialLoading) || loading}
          onPress={() => handleSocial("apple")}
        />
      ) : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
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
