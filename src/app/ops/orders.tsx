import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { ShoppingCart } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "FULFILLED",
  "CANCELLED",
  "REFUNDED",
] as const;

interface AdminOrderDTO {
  id: string;
  orderNumber: string;
  totalCents: number;
  currency: string;
  status: string;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  createdAt: string;
  user?: { name?: string; email?: string } | null;
  items?: Array<{
    id: string;
    productTitle: string;
    quantity: number;
  }>;
}

function OrdersBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [filter, setFilter] = useState<string>("ALL");
  const [statusTarget, setStatusTarget] = useState<AdminOrderDTO | null>(null);

  const query = useQuery({
    queryKey: ["ops", "orders"],
    queryFn: () => apiFetch<{ orders: AdminOrderDTO[] }>("/api/v1/admin/orders"),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/api/v1/admin/orders/${id}/status`, {
        method: "PATCH",
        body: { status },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["ops", "orders"] });
    },
    onError: (err) => {
      Alert.alert("Update Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const orders = query.data?.orders ?? [];
  const filtered = useMemo(
    () => (filter === "ALL" ? orders : orders.filter((o) => o.status === filter)),
    [orders, filter]
  );

  const filterTabs = ["ALL", ...ORDER_STATUSES];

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
        <Text style={[styles.heading, { color: colors.foreground }]}>Global Orders</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Monitor SkrachShop commerce fulfillment and update order statuses.
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {filterTabs.map((t) => {
          const active = filter === t;
          return (
            <Pressable
              key={t}
              onPress={() => setFilter(t)}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                {t.replace("_", " ")}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={110} borderRadius={Radii.xl} />
          <Skeleton height={110} borderRadius={Radii.xl} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={24} color={colors.primary} />}
          title="No orders found"
          description="Orders matching this status filter will appear here."
        />
      ) : (
        filtered.map((order) => (
          <Card key={order.id} style={styles.card}>
            <View style={styles.titleRow}>
              <Text style={[styles.orderNum, { color: colors.foreground }]}>
                #{order.orderNumber || order.id.slice(0, 8)}
              </Text>
              <Badge
                label={order.status.replace("_", " ")}
                variant={
                  order.status === "FULFILLED" || order.status === "PAID"
                    ? "success"
                    : order.status === "CANCELLED" || order.status === "REFUNDED"
                      ? "destructive"
                      : "warning"
                }
              />
            </View>
            <Text style={[styles.customer, { color: colors.foreground }]}>
              {order.customerName || order.user?.name || "Customer"} ·{" "}
              <Text style={{ color: colors.primary }}>
                {formatMoney(order.totalCents, order.currency)}
              </Text>
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>
              {order.customerEmail || order.user?.email || ""} ·{" "}
              {formatShortDate(order.createdAt).day} {formatShortDate(order.createdAt).month}
            </Text>
            {order.items && order.items.length > 0 ? (
              <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={2}>
                Items: {order.items.map((i) => `${i.quantity}× ${i.productTitle}`).join(", ")}
              </Text>
            ) : null}
            <Button
              title="Update Fulfillment Status"
              variant="outline"
              size="sm"
              fullWidth
              onPress={() => setStatusTarget(order)}
              style={{ marginTop: 4 }}
            />
          </Card>
        ))
      )}

      <Modal
        visible={Boolean(statusTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Update Order #{statusTarget?.orderNumber || statusTarget?.id.slice(0, 8)}
            </Text>
            <View style={{ gap: 8 }}>
              {ORDER_STATUSES.map((s) => {
                const current = statusTarget?.status === s;
                return (
                  <Button
                    key={s}
                    title={current ? `${s.replace("_", " ")} (Current)` : s.replace("_", " ")}
                    variant={current ? "primary" : "outline"}
                    size="sm"
                    fullWidth
                    disabled={current || updateStatusMutation.isPending}
                    onPress={() => {
                      if (statusTarget) {
                        updateStatusMutation.mutate({ id: statusTarget.id, status: s });
                      }
                    }}
                  />
                );
              })}
            </View>
            <Button
              title="Cancel"
              variant="ghost"
              size="sm"
              fullWidth
              onPress={() => setStatusTarget(null)}
            />
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsOrdersScreen() {
  return (
    <OperationsPinGuard>
      <OrdersBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: 12,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  tabs: {
    gap: 8,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  card: {
    padding: 14,
    gap: 5,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderNum: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  customer: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  meta: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
});
