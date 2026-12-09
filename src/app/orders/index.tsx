import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Package } from "lucide-react-native";
import React from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton, type BadgeVariant } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

interface CustomerOrderDTO {
  id: string;
  orderNumber: string;
  status: string;
  totalCents: number;
  currency: string;
  createdAt: string;
  items: Array<{
    id: string;
    productTitle: string;
    variantLabel: string;
    quantity: number;
    lineTotalCents: number;
  }>;
}

function statusVariant(status: string): BadgeVariant {
  switch (status) {
    case "PAID":
    case "FULFILLED":
      return "success";
    case "PROCESSING":
      return "secondary";
    case "PENDING_PAYMENT":
      return "warning";
    case "CANCELLED":
    case "REFUNDED":
      return "destructive";
    default:
      return "outline";
  }
}

export default function OrdersScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["shop", "orders"],
    queryFn: () => apiFetch<{ orders: CustomerOrderDTO[] }>("/api/v1/shop/orders"),
  });

  const orders = query.data?.orders ?? [];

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
    >
      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={130} borderRadius={Radii.lg} />
          <Skeleton height={130} borderRadius={Radii.lg} />
        </View>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package size={24} color={colors.primary} />}
          title="No orders yet"
          description="Orders placed on web or mobile will appear here with live status updates."
          actionLabel="Explore SkrachShop"
          onAction={() => router.navigate("/(tabs)/shop")}
        />
      ) : (
        orders.map((order) => (
          <Card key={order.id} style={styles.orderCard}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={[styles.orderNum, { color: colors.foreground }]}>
                  {order.orderNumber}
                </Text>
                <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
                  {formatShortDate(order.createdAt).full}
                </Text>
              </View>
              <Badge
                label={order.status.replace("_", " ")}
                variant={statusVariant(order.status)}
              />
            </View>

            <View style={{ gap: 4 }}>
              {order.items.map((item) => (
                <Text
                  key={item.id}
                  numberOfLines={1}
                  style={[styles.itemLine, { color: colors.mutedForeground }]}
                >
                  {item.quantity}x {item.productTitle} · {item.variantLabel}
                </Text>
              ))}
            </View>

            <View style={[styles.footerRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.totalText, { color: colors.foreground }]}>
                {formatMoney(order.totalCents, order.currency)}
              </Text>
              {order.status === "PENDING_PAYMENT" ? (
                <Button
                  title="Complete Payment"
                  variant="primary"
                  size="sm"
                  onPress={() => router.push(`/checkout/${order.id}`)}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: 12,
    paddingBottom: 36,
  },
  orderCard: {
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  orderNum: {
    fontSize: 15,
    fontWeight: "800",
  },
  dateText: {
    fontSize: 12,
    marginTop: 2,
  },
  itemLine: {
    fontSize: 13,
  },
  footerRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalText: {
    fontSize: 16,
    fontWeight: "800",
  },
});
