import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button, Card, Input, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";
import type { UserProfileDTO } from "@/types/api";

export default function PersonalInformationScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { refreshSession } = useAppSession();

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const profileQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: () => apiFetch<{ profile: UserProfileDTO }>("/api/v1/users/me"),
  });

  useEffect(() => {
    const p = profileQuery.data?.profile;
    if (!p) return;
    setName(p.name || "");
    setBio(p.profile?.bio || "");
    setPhone(p.profile?.phone || "");
    setAddress(p.profile?.address || "");
  }, [profileQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/users/me", {
        method: "PATCH",
        body: {
          name: name.trim(),
          bio: bio.trim(),
          phone: phone.trim(),
          address: address.trim(),
        },
      }),
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({ type: "success", text: "Profile updated across mobile & web!" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users", "me"] }),
        refreshSession(),
      ]);
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to save changes.",
      });
    },
  });

  const handleSave = () => {
    if (name.trim().length < 2) {
      setFeedback({ type: "error", text: "Full Name is required." });
      return;
    }
    setFeedback(null);
    updateMutation.mutate();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.card}>
          {profileQuery.isLoading ? (
            <View style={{ gap: 14 }}>
              <Skeleton height={44} />
              <Skeleton height={96} />
              <Skeleton height={44} />
              <Skeleton height={44} />
            </View>
          ) : (
            <>
              <Input
                label="Full Name"
                value={name}
                onChangeText={setName}
                placeholder="Your full name"
                autoCapitalize="words"
              />

              <Input
                label="Bio"
                value={bio}
                onChangeText={setBio}
                placeholder="Tell the community about yourself..."
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={styles.bioInput}
              />

              <Input
                label="Phone Number"
                value={phone}
                onChangeText={setPhone}
                placeholder="+254 700 000000"
                keyboardType="phone-pad"
              />

              <Input
                label="Address / Location"
                value={address}
                onChangeText={setAddress}
                placeholder="Nairobi, Kenya"
              />

              {feedback ? (
                <View
                  style={[
                    styles.banner,
                    {
                      backgroundColor:
                        feedback.type === "success"
                          ? colors.successSoft
                          : colors.destructiveSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.bannerText,
                      {
                        color:
                          feedback.type === "success"
                            ? colors.success
                            : colors.destructive,
                      },
                    ]}
                  >
                    {feedback.text}
                  </Text>
                </View>
              ) : null}

              <Button
                title="Save Changes"
                variant="primary"
                size="lg"
                fullWidth
                loading={updateMutation.isPending}
                onPress={handleSave}
              />
            </>
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
  },
  card: {
    gap: 14,
  },
  bioInput: {
    minHeight: 92,
  },
  banner: {
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
