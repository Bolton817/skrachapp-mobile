import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, type Href } from "expo-router";
import {
  ArrowRight,
  Lock,
  PackageCheck,
  Settings2,
  ShieldAlert,
} from "lucide-react-native";
import React from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Button, EmptyState } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useOperationsPin } from "@/context/operations-pin-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { OPERATIONS_MODULES } from "@/lib/operations-modules";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";

interface PendingProductsCountResponse {
  counts?: {
    PENDING?: number;
  };
}

function OpsHubContent() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { role } = useAppSession();
  const { permissions, lock, refreshStatus } = useOperationsPin();

  const canReviewProducts = role === "ADMIN" || permissions.includes("SHOP_PRODUCTS");

  const pendingProductsQuery = useQuery({
    queryKey: ["ops", "products", "pending-count"],
    queryFn: () =>
      apiFetch<PendingProductsCountResponse>("/api/v1/admin/products?status=PENDING"),
    enabled: canReviewProducts,
    staleTime: 20_000,
  });

  const pendingProductCount = Number(pendingProductsQuery.data?.counts?.PENDING ?? 0) || 0;

  const visibleModules =
    role === "ADMIN"
      ? OPERATIONS_MODULES
      : OPERATIONS_MODULES.filter((mod) => permissions.includes(mod.id));

  const onRefresh = () => {
    void Promise.all([
      refreshStatus(),
      canReviewProducts ? pendingProductsQuery.refetch() : Promise.resolve(),
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={pendingProductsQuery.isRefetching}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: colors.foreground }]}>Operations Hub</Text>
          <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
            Select an operational task module below.
          </Text>
        </View>
        <Button
          title="Lock"
          variant="outline"
          size="sm"
          onPress={lock}
          leftIcon={<Lock size={14} color={colors.foreground} />}
        />
      </View>

      {/* Admin-only Full-Width Top Card: Admin Dashboard & Analytics */}
      {role === "ADMIN" ? (
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push("/ops/dashboard");
          }}
          style={({ pressed }) => [
            styles.dashboardCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: pressed ? 0.92 : 1,
            },
          ]}
        >
          <View style={styles.dashboardWatermark} pointerEvents="none">
            <ShieldAlert size={76} color={colors.foreground} strokeWidth={1.5} />
          </View>
          <View style={styles.dashboardContent}>
            <View style={styles.dashboardLeft}>
              <View style={[styles.dashboardIconBox, { backgroundColor: colors.primarySoft }]}>
                <ShieldAlert size={20} color={BrandColors.burntOrange} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.dashboardTitle, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  Admin Dashboard &amp; Analytics
                </Text>
                <Text
                  style={[styles.dashboardSub, { color: colors.mutedForeground }]}
                  numberOfLines={1}
                >
                  Platform-wide performance stats, analytics, and telemetry.
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.statsPill,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                },
              ]}
            >
              <Text style={[styles.statsPillText, { color: BrandColors.burntOrange }]}>Stats</Text>
              <ArrowRight size={12} color={BrandColors.burntOrange} />
            </View>
          </View>
        </Pressable>
      ) : null}

      {/* Live Pending Shop Product Review Alert Banner */}
      {canReviewProducts && pendingProductCount > 0 ? (
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push({ pathname: "/ops/products", params: { status: "PENDING" } });
          }}
          style={({ pressed }) => [
            styles.alertBanner,
            {
              backgroundColor: colors.warningSoft,
              borderColor: "rgba(245, 158, 11, 0.35)",
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <View style={styles.alertLeft}>
            <View style={styles.alertIconBox}>
              <PackageCheck size={17} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.alertTitle, { color: colors.foreground }]} numberOfLines={1}>
                {pendingProductCount} SkrachShop Product{pendingProductCount === 1 ? "" : "s"}{" "}
                Pending Review
              </Text>
              <Text
                style={[styles.alertSub, { color: colors.mutedForeground }]}
                numberOfLines={1}
              >
                Artist submissions await Management approval.
              </Text>
            </View>
          </View>
          <View style={styles.alertAction}>
            <Text style={[styles.alertActionText, { color: colors.warning }]}>Review</Text>
            <ArrowRight size={14} color={colors.warning} />
          </View>
        </Pressable>
      ) : null}

      {/* 2-Column Operational Modules Grid */}
      {visibleModules.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Settings2 size={32} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            No Modules Assigned
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
            You currently do not have permissions to access any operational modules. Contact an
            Administrator to be assigned tasks.
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {visibleModules.map((mod) => {
            const Icon = mod.icon;
            const badgeCount = mod.id === "SHOP_PRODUCTS" ? pendingProductCount : 0;

            return (
              <Pressable
                key={mod.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  router.push(mod.href as Href);
                }}
                style={({ pressed }) => [
                  styles.tileWrap,
                  { transform: [{ scale: pressed ? 0.97 : 1 }] },
                ]}
              >
                <LinearGradient
                  colors={mod.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.tileGradient}
                >
                  {/* Watermark icon top-right */}
                  <View style={styles.tileWatermark} pointerEvents="none">
                    <Icon size={54} color="#FFFFFF" strokeWidth={1.6} />
                  </View>

                  {badgeCount > 0 ? (
                    <View style={styles.pendingPill}>
                      <Text style={styles.pendingPillText}>{badgeCount} pending</Text>
                    </View>
                  ) : null}

                  <View style={styles.tileForeground}>
                    <View style={styles.tileIconBadge}>
                      <Icon size={17} color="#FFFFFF" />
                    </View>
                    <Text style={styles.tileTitle} numberOfLines={2}>
                      {mod.title}
                    </Text>
                    <Text
                      style={[styles.tileDesc, { color: mod.subtitleColor }]}
                      numberOfLines={2}
                    >
                      {mod.description}
                    </Text>
                  </View>
                </LinearGradient>
              </Pressable>
            );
          })}

          {/* Admin-only Dashed Card: Assign Tasks */}
          {role === "ADMIN" ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                router.push("/ops/assignments");
              }}
              style={({ pressed }) => [
                styles.tileWrap,
                styles.assignTile,
                {
                  backgroundColor: colors.card,
                  borderColor: pressed ? colors.primary : colors.border,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
              ]}
            >
              <View style={[styles.assignIconCircle, { backgroundColor: colors.primarySoft }]}>
                <Settings2 size={20} color={colors.primary} />
              </View>
              <Text style={[styles.assignTitle, { color: colors.foreground }]}>Assign Tasks</Text>
              <Text
                style={[styles.assignDesc, { color: colors.mutedForeground }]}
                numberOfLines={2}
              >
                Allocate modules to Management staff.
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

export default function OpsTabScreen() {
  const { colors } = useAppTheme();
  const { role } = useAppSession();

  if (role !== "ADMIN" && role !== "MANAGEMENT") {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          icon={<ShieldAlert size={24} color={colors.destructive} />}
          title="Operations Access Required"
          description="This hub is restricted to authorized Skrach Art Management and Admin staff."
        />
      </View>
    );
  }

  return (
    <OperationsPinGuard>
      <OpsHubContent />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: Spacing.bottomNavClearance + 56,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  heading: {
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 12,
    marginTop: 2,
  },
  dashboardCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 14,
    overflow: "hidden",
    position: "relative",
  },
  dashboardWatermark: {
    position: "absolute",
    right: -8,
    bottom: -10,
    opacity: 0.06,
  },
  dashboardContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  dashboardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  dashboardIconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardTitle: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  dashboardSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  statsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  statsPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 12,
    borderRadius: Radii.xl,
    borderWidth: 1,
  },
  alertLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  alertIconBox: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    backgroundColor: "#F59E0B",
    alignItems: "center",
    justifyContent: "center",
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: "800",
  },
  alertSub: {
    fontSize: 11,
    marginTop: 1,
  },
  alertAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  alertActionText: {
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  emptyDesc: {
    fontSize: 12.5,
    textAlign: "center",
    lineHeight: 18,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 11,
  },
  tileWrap: {
    width: "48.5%",
    minHeight: 132,
    borderRadius: Radii.xl,
    overflow: "hidden",
  },
  tileGradient: {
    flex: 1,
    padding: 13,
    justifyContent: "flex-end",
    position: "relative",
  },
  tileWatermark: {
    position: "absolute",
    top: 4,
    right: 4,
    opacity: 0.2,
  },
  pendingPill: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 5,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  pendingPillText: {
    color: "#C2410C",
    fontSize: 10,
    fontWeight: "800",
  },
  tileForeground: {
    gap: 4,
    zIndex: 2,
  },
  tileIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  tileTitle: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "800",
    lineHeight: 17,
  },
  tileDesc: {
    fontSize: 11,
    lineHeight: 15,
  },
  assignTile: {
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    gap: 6,
  },
  assignIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  assignTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    textAlign: "center",
  },
  assignDesc: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
});
