import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Palette,
  RefreshCw,
  Shield,
  Sparkles,
  WifiOff,
} from "lucide-react-native";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { Radii, Spacing } from "@/theme/tokens";
import type { MobileConfigDTO, UserRole } from "@/types/api";

const PREVIEW_ROLES: Array<{ role: UserRole; label: string; hint: string }> = [
  { role: "USER", label: "User", hint: "4 balanced tabs" },
  { role: "ARTIST", label: "Artist", hint: "5 tabs + Studio FAB" },
  { role: "ADMIN", label: "Admin / Ops", hint: "5 tabs + Ops FAB" },
];

export default function HomeTabScreen() {
  const { colors, isDark, toggleTheme } = useAppTheme();
  const { user, role, isAuthenticated, setPreviewRole } = useAppSession();

  const configQuery = useQuery({
    queryKey: ["mobile", "config"],
    queryFn: () => apiFetch<MobileConfigDTO>("/api/v1/mobile/config", { skipAuth: true }),
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Card style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <Badge label="STAGE 2 FOUNDATION" variant="primary" />
          <Badge label={isDark ? "DARK MODE" : "LIGHT MODE"} variant="outline" />
        </View>
        <Text style={[styles.heroTitle, { color: colors.foreground }]}>
          Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : " to Skrach Art"}
        </Text>
        <Text style={[styles.heroSubtitle, { color: colors.mutedForeground }]}>
          Unified iOS & Android shell wired to the shared Skrachart Next.js backend,
          Better Auth Expo SecureStore sessions, and role-aware floating navigation.
        </Text>
        <View style={styles.heroActions}>
          <Button
            title={isDark ? "Switch to Soft Cream" : "Switch to Pitch Dark"}
            variant="primary"
            size="sm"
            onPress={toggleTheme}
            leftIcon={<Sparkles size={15} color="#FFFFFF" />}
          />
          <Button
            title="Ping Backend"
            variant="outline"
            size="sm"
            loading={configQuery.isFetching}
            onPress={() => configQuery.refetch()}
            leftIcon={<RefreshCw size={14} color={colors.foreground} />}
          />
        </View>
      </Card>

      <Card>
        <View style={styles.sectionTitleRow}>
          <Palette size={17} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Role-Aware Navigation Preview
          </Text>
        </View>
        <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
          {isAuthenticated
            ? `Signed in as ${user?.email} (${role}).`
            : "Tap a role below to preview how the floating glass BottomNav adapts dynamically:"}
        </Text>

        {!isAuthenticated ? (
          <View style={styles.roleRow}>
            {PREVIEW_ROLES.map((item) => {
              const selected = role === item.role;
              return (
                <Pressable
                  key={item.role}
                  onPress={() => setPreviewRole(item.role)}
                  style={[
                    styles.roleChip,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.muted,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.roleChipTitle,
                      { color: selected ? colors.primary : colors.foreground },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text style={[styles.roleChipHint, { color: colors.mutedForeground }]}>
                    {item.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Card>

      <Card>
        <View style={styles.sectionTitleRow}>
          <Shield size={17} color={colors.secondary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Backend Communication Status
          </Text>
        </View>

        <Text style={[styles.mono, { color: colors.mutedForeground }]}>
          API: {APP_CONFIG.apiBaseUrl}
        </Text>

        {configQuery.isSuccess ? (
          <View style={[styles.statusBanner, { backgroundColor: colors.successSoft }]}>
            <CheckCircle2 size={16} color={colors.success} />
            <Text style={[styles.statusText, { color: colors.success }]}>
              Connected · Scheme `{configQuery.data.scheme}://` · Min v
              {configQuery.data.minVersion}
            </Text>
          </View>
        ) : configQuery.isError ? (
          <View style={[styles.statusBanner, { backgroundColor: colors.warningSoft }]}>
            <WifiOff size={16} color={colors.warning} />
            <Text style={[styles.statusText, { color: colors.warning }]}>
              Backend unreachable at {APP_CONFIG.apiBaseUrl}. Set EXPO_PUBLIC_API_URL in
              .env for local testing.
            </Text>
          </View>
        ) : (
          <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
            Checking /api/v1/mobile/config...
          </Text>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
    gap: Spacing.lg,
  },
  heroCard: {
    gap: 10,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  heroActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  sectionDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  roleRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  roleChip: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  roleChipTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  roleChipHint: {
    fontSize: 10.5,
  },
  mono: {
    fontSize: 12,
    marginBottom: 10,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: Radii.md,
  },
  statusText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
  },
});
