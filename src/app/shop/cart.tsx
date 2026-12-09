import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react-native";
import React from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

interface CartItemDTO {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
  productTitle: string;
  productSlug: string;
  productImageUrl: string | null;
  variantLabel: string;
  unitPriceCents: number;
  lineTotalCents: number;
  currency: string;
  availableQuantity: number;
  isAvailable: boolean;
  isPurchasable: boolean;
}

interface CartResponse {
  cartItems: CartItemDTO[];
  subtotalCents: number;
  currency: string;
}

export default function CartScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { user } = useAppSession();

  const cartQuery = useQuery({
    queryKey: ["shop", "cart"],
    queryFn: () => apiFetch<CartResponse>("/api/v1/shop/cart"),
  });

  const updateQtyMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) =>
      apiFetch(`/api/v1/shop/cart/items/${id}`, {
        method: "PATCH",
        body: { quantity },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["shop", "cart"] });
    },
    onError: (err) => {
      Alert.alert("Cart Update Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/shop/cart/items/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["shop", "cart"] });
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ order: { id: string } }>("/api/v1/shop/orders", {
        method: "POST",
        body: {
          customerName: user?.name,
          customerEmail: user?.email,
        },
      }),
    onSuccess: (res) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["shop", "cart"] });
      void queryClient.invalidateQueries({ queryKey: ["shop", "orders"] });
      router.push(`/checkout/${res.order.id}`);
    },
    onError: (err) => {
      Alert.alert(
        "Checkout Error",
        err instanceof ApiError ? err.message : "Could not start checkout."
      );
    },
  });

  const items = cartQuery.data?.cartItems ?? [];
  const subtotalCents = cartQuery.data?.subtotalCents ?? 0;
  const currency = cartQuery.data?.currency ?? "KES";
  const allPurchasable = items.length > 0 && items.every((item) => item.isPurchasable);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={cartQuery.isRefetching}
            onRefresh={() => {
              void cartQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {cartQuery.isLoading ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={100} borderRadius={Radii.lg} />
            <Skeleton height={100} borderRadius={Radii.lg} />
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart size={24} color={colors.primary} />}
            title="Your cart is empty"
            description="Items you add on web or mobile stay synced right here."
            actionLabel="Browse SkrachShop"
            onAction={() => router.navigate("/(tabs)/shop")}
          />
        ) : (
          <>
            {items.map((item) => (
              <Card key={item.id} style={styles.itemCard}>
                <Pressable
                  onPress={() => router.push(`/shop/${item.productSlug}`)}
                  style={styles.itemTop}
                >
                  <Image
                    source={{
                      uri: optimizeImageUrl(item.productImageUrl, { width: 200 }) ?? undefined,
                    }}
                    style={[styles.thumb, { backgroundColor: colors.muted }]}
                    contentFit="cover"
                  />
                  <View style={styles.itemInfo}>
                    <Text
                      numberOfLines={2}
                      style={[styles.itemTitle, { color: colors.foreground }]}
                    >
                      {item.productTitle}
                    </Text>
                    <Text style={[styles.variantText, { color: colors.mutedForeground }]}>
                      {item.variantLabel}
                    </Text>
                    <Text style={[styles.itemPrice, { color: colors.primary }]}>
                      {formatMoney(item.lineTotalCents, item.currency)}
                    </Text>
                    {!item.isPurchasable ? (
                      <Badge
                        label={
                          !item.isAvailable
                            ? "Unavailable"
                            : `Only ${item.availableQuantity} left`
                        }
                        variant="destructive"
                      />
                    ) : null}
                  </View>
                </Pressable>

                <View style={[styles.itemFooter, { borderTopColor: colors.border }]}>
                  <View style={styles.stepper}>
                    <Pressable
                      disabled={item.quantity <= 1 || updateQtyMutation.isPending}
                      onPress={() =>
                        updateQtyMutation.mutate({
                          id: item.id,
                          quantity: Math.max(1, item.quantity - 1),
                        })
                      }
                      style={[styles.stepBtn, { backgroundColor: colors.muted }]}
                    >
                      <Minus size={14} color={colors.foreground} />
                    </Pressable>
                    <Text style={[styles.qtyText, { color: colors.foreground }]}>
                      {item.quantity}
                    </Text>
                    <Pressable
                      disabled={
                        item.quantity >= item.availableQuantity ||
                        updateQtyMutation.isPending
                      }
                      onPress={() =>
                        updateQtyMutation.mutate({
                          id: item.id,
                          quantity: item.quantity + 1,
                        })
                      }
                      style={[styles.stepBtn, { backgroundColor: colors.muted }]}
                    >
                      <Plus size={14} color={colors.foreground} />
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => removeMutation.mutate(item.id)}
                    style={styles.removeBtn}
                  >
                    <Trash2 size={15} color={colors.destructive} />
                    <Text style={[styles.removeText, { color: colors.destructive }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>
              </Card>
            ))}

            <Card style={{ gap: 8 }}>
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
                  Subtotal ({items.reduce((s, i) => s + i.quantity, 0)} items)
                </Text>
                <Text style={[styles.summaryValue, { color: colors.foreground }]}>
                  {formatMoney(subtotalCents, currency)}
                </Text>
              </View>
              <Text style={[styles.shippingHint, { color: colors.mutedForeground }]}>
                Delivery fees and payment method (M-Pesa Daraja or Card) are confirmed on
                the next step.
              </Text>
            </Card>
          </>
        )}
      </ScrollView>

      {items.length > 0 ? (
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.card, borderTopColor: colors.border },
          ]}
        >
          <Button
            title={`Proceed to Checkout · ${formatMoney(subtotalCents, currency)}`}
            variant="primary"
            size="lg"
            fullWidth
            disabled={!allPurchasable}
            loading={createOrderMutation.isPending}
            onPress={() => createOrderMutation.mutate()}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: 12,
    paddingBottom: 110,
  },
  itemCard: {
    gap: 12,
  },
  itemTop: {
    flexDirection: "row",
    gap: 12,
  },
  thumb: {
    width: 78,
    height: 78,
    borderRadius: Radii.md,
  },
  itemInfo: {
    flex: 1,
    gap: 4,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  variantText: {
    fontSize: 12.5,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: "800",
  },
  itemFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: Radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: {
    fontSize: 14.5,
    fontWeight: "700",
    minWidth: 18,
    textAlign: "center",
  },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  removeText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: "800",
  },
  shippingHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 26,
  },
});
