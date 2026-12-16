import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CalendarDays,
  DollarSign,
  FileImage,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react-native";
import React from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

interface AnalyticsResponse {
  analytics: {
    totalUsers: number;
    activeSubscriptions: number;
    totalRevenue: number;
    totalOrders: number;
    pendingPayouts: number;
    totalMedia: number;
    totalWorkshops: number;
    activeManagers: number;
    recentUsers: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      image: string | null;
      createdAt: string;
    }>;
    recentOrders: Array<{
      id: string;
      status: string;
      total: number;
      currency?: string;
      createdAt: string;
      user?: { name: string; email: string } | null;
    }>;
  };
}

function DashboardBody() {
  const { colors } = useAppTheme();
  const { role } = useAppSession();

  const query = useQuery({
    queryKey: ["ops", "dashboard", "analytics"],
    queryFn: () => apiFetch<AnalyticsResponse>("/api/v1/admin/analytics"),
    enabled: role === "ADMIN",
  });

  if (role !== "ADMIN") {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          title="Administrator Only"
          description="Platform-wide analytics and telemetry are restricted to Admin accounts."
        />
      </View>
    );
  }

  const stats = query.data?.analytics;

  const kpis = stats
    ? [
        {
          label: "Total Users",
          value: stats.totalUsers.toLocaleString(),
          sub: `${stats.activeManagers} Managers`,
          icon: Users,
          tint: "#06B6D4",
        },
        {
          label: "Total Revenue",
          value: `KES ${Math.round(stats.totalRevenue).toLocaleString()}`,
          sub: `${stats.totalOrders} Paid Orders`,
          icon: DollarSign,
          tint: "#10B981",
        },
        {
          label: "Pending Payouts",
          value: String(stats.pendingPayouts),
          sub: "Awaiting Review",
          icon: Wallet,
          tint: "#F59E0B",
        },
        {
          label: "Active Premium",
          value: String(stats.activeSubscriptions),
          sub: "Subscriptions",
          icon: Activity,
          tint: "#EC4899",
        },
        {
          label: "Community Media",
          value: stats.totalMedia.toLocaleString(),
          sub: "Artworks & Reels",
          icon: FileImage,
          tint: "#F97316",
        },
        {
          label: "Initiatives",
          value: String(stats.totalWorkshops),
          sub: "Workshops & Sessions",
          icon: CalendarDays,
          tint: "#6366F1",
        },
      ]
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => {
            void query.refetch();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={[styles.heading, { color: colors.foreground }]}>
          Admin Dashboard &amp; Analytics
        </Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Live platform-wide KPIs, recent signups, and commerce activity.
        </Text>
      </View>

      {query.isLoading ? (
        <View style={styles.kpiGrid}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.kpiCell}>
              <Skeleton height={92} borderRadius={Radii.lg} />
            </View>
          ))}
        </View>
      ) : !stats ? (
        <EmptyState
          title="Could not load analytics"
          description="Pull down to refresh platform telemetry."
        />
      ) : (
        <>
          <View style={styles.kpiGrid}>
            {kpis.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} style={styles.kpiCard}>
                  <View style={styles.kpiTop}>
                    <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>
                      {item.label}
                    </Text>
                    <View style={[styles.kpiIcon, { backgroundColor: `${item.tint}20` }]}>
                      <Icon size={15} color={item.tint} />
                    </View>
                  </View>
                  <Text
                    style={[styles.kpiValue, { color: colors.foreground }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {item.value}
                  </Text>
                  <Text style={[styles.kpiSub, { color: colors.mutedForeground }]}>
                    {item.sub}
                  </Text>
                </Card>
              );
            })}
          </View>

          {/* Recent Orders */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <ShoppingCart size={16} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Recent Orders
              </Text>
            </View>
            {stats.recentOrders.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.mutedForeground }]}>
                No recent orders yet.
              </Text>
            ) : (
              stats.recentOrders.map((order) => (
                <View
                  key={order.id}
                  style={[styles.listRow, { borderTopColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>
                      {order.user?.name || "Customer"}
                    </Text>
                    <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                      {formatShortDate(order.createdAt).day} {formatShortDate(order.createdAt).month} ·{" "}
                      {order.currency || "KES"} {Math.round(order.total).toLocaleString()}
                    </Text>
                  </View>
                  <Badge
                    label={order.status}
                    variant={
                      order.status === "PAID" || order.status === "FULFILLED"
                        ? "success"
                        : order.status === "CANCELLED"
                          ? "destructive"
                          : "warning"
                    }
                  />
                </View>
              ))
            )}
          </Card>

          {/* Recent Signups */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Users size={16} color={colors.secondary} />
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Newest Members
              </Text>
            </View>
            {stats.recentUsers.length === 0 ? (
              <Text style={[styles.emptyInline, { color: colors.mutedForeground }]}>
                No users found.
              </Text>
            ) : (
              stats.recentUsers.map((u) => (
                <View key={u.id} style={[styles.listRow, { borderTopColor: colors.border }]}>
                  <Avatar uri={u.image} name={u.name} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>
                      {u.name}
                    </Text>
                    <Text style={[styles.rowSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {u.email}
                    </Text>
                  </View>
                  <Badge label={u.role} variant="outline" />
                </View>
              ))
            )}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

export default function OpsDashboardScreen() {
  return (
    <OperationsPinGuard>
      <DashboardBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: 14,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  kpiCell: {
    width: "48.5%",
  },
  kpiCard: {
    width: "48.5%",
    padding: 13,
    gap: 5,
  },
  kpiTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    flex: 1,
  },
  kpiIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: "800",
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 11,
  },
  sectionCard: {
    padding: 14,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  emptyInline: {
    fontSize: 12.5,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  rowSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
});
