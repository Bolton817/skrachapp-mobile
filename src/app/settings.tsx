import { useRouter } from "expo-router";
import {
  ChevronRight,
  Crown,
  FileText,
  LogOut,
  Monitor,
  Moon,
  Package,
  Shield,
  Sun,
  Trash2,
  User as UserIcon,
} from "lucide-react-native";
import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheetModal, Button, Card, Input } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { Radii, Spacing, type ThemeMode } from "@/theme/tokens";

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, mode, setMode } = useAppTheme();
  const { user, signOut } = useAppSession();

  const [signingOut, setSigningOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/(auth)/login");
    } finally {
      setSigningOut(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deletePhrase.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Please type "DELETE" to confirm permanent account deletion.');
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    try {
      await apiFetch("/api/v1/users/me", {
        method: "DELETE",
        body: { confirmation: "DELETE" },
      });
      setDeleteOpen(false);
      await signOut();
      Alert.alert("Account Deleted", "Your Skrach Art account has been permanently removed.");
      router.replace("/(auth)/login");
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Could not delete account right now."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Appearance
        </Text>
        <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>
          Choose between Soft Cream light mode, Pitch Dark mode, or match your device.
        </Text>
        <View style={styles.optionRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = mode === opt.value;
            const Icon = opt.icon;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setMode(opt.value)}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Icon size={16} color={active ? colors.primary : colors.foreground} />
                <Text
                  style={[
                    styles.optionLabel,
                    { color: active ? colors.primary : colors.foreground },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card padded={false}>
        <Pressable
          onPress={() => router.push("/profile/personal")}
          style={[styles.navRow, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
        >
          <UserIcon size={18} color={colors.foreground} />
          <Text style={[styles.navRowLabel, { color: colors.foreground }]}>
            Personal Information
          </Text>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>

        <Pressable
          onPress={() => router.push("/orders")}
          style={[styles.navRow, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
        >
          <Package size={18} color={colors.foreground} />
          <Text style={[styles.navRowLabel, { color: colors.foreground }]}>
            My Orders
          </Text>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>

        <Pressable
          onPress={() => router.push("/subscribe")}
          style={[styles.navRow, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
        >
          <Crown size={18} color={colors.gold} />
          <Text style={[styles.navRowLabel, { color: colors.foreground }]}>
            Membership Status
          </Text>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>

        <Pressable
          onPress={() => router.push("/legal/privacy")}
          style={[styles.navRow, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
        >
          <Shield size={18} color={colors.foreground} />
          <Text style={[styles.navRowLabel, { color: colors.foreground }]}>
            Privacy Policy
          </Text>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>

        <Pressable
          onPress={() => router.push("/legal/terms")}
          style={styles.navRow}
        >
          <FileText size={18} color={colors.foreground} />
          <Text style={[styles.navRowLabel, { color: colors.foreground }]}>
            Terms of Service
          </Text>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>
      </Card>

      <Card style={styles.dangerCard}>
        <Button
          title="Sign Out"
          variant="outline"
          fullWidth
          loading={signingOut}
          onPress={handleSignOut}
          leftIcon={<LogOut size={16} color={colors.foreground} />}
        />

        {user?.role !== "ADMIN" ? (
          <Button
            title="Delete Account"
            variant="destructive"
            fullWidth
            onPress={() => {
              setDeletePhrase("");
              setDeleteError(null);
              setDeleteOpen(true);
            }}
            leftIcon={<Trash2 size={16} color="#FFFFFF" />}
          />
        ) : null}
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          App Information
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Signed in: {user?.email || "Not signed in"}
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Version: {APP_CONFIG.appVersion} · Scheme: {APP_CONFIG.scheme}://
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Backend: {APP_CONFIG.apiBaseUrl}
        </Text>
      </Card>

      <BottomSheetModal
        visible={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete Account Permanently"
      >
        <View style={styles.sheetBody}>
          <Text style={[styles.sheetDesc, { color: colors.mutedForeground }]}>
            This permanently deletes your Skrach Art account across both mobile and web,
            revokes all active sessions, and anonymizes your personal profile data.
          </Text>

          <Input
            label='Type "DELETE" to confirm'
            value={deletePhrase}
            onChangeText={setDeletePhrase}
            placeholder="DELETE"
            autoCapitalize="characters"
            error={deleteError}
          />

          <View style={styles.sheetActions}>
            <Button
              title="Cancel"
              variant="outline"
              onPress={() => setDeleteOpen(false)}
              disabled={deleting}
              style={{ flex: 1 }}
            />
            <Button
              title="Permanently Delete"
              variant="destructive"
              loading={deleting}
              onPress={handleConfirmDelete}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </BottomSheetModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 36,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: "row",
    gap: 8,
  },
  optionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  optionLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 15,
  },
  navRowLabel: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "600",
  },
  dangerCard: {
    gap: 10,
  },
  meta: {
    fontSize: 12.5,
    marginTop: 4,
  },
  sheetBody: {
    gap: 14,
  },
  sheetDesc: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  sheetActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
});
