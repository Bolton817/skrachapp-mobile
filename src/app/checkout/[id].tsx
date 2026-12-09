import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  CheckCircle2,
  CreditCard,
  Smartphone,
  Truck,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Badge, Button, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

interface OrderDetailDTO {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  currency: string;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  shippingAddress: string | null;
  deliveryMethod: string | null;
  deliveryNotes: string | null;
  items: Array<{
    id: string;
    productTitle: string;
    variantLabel: string;
    quantity: number;
    lineTotalCents: number;
    currency: string;
  }>;
}

interface PaymentInitResponse {
  success: boolean;
  paymentId: string;
  providerReference?: string;
  checkoutUrl?: string | null;
  message?: string;
}

export default function CheckoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"MPESA" | "CARD">("MPESA");
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [polling, setPolling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const orderQuery = useQuery({
    queryKey: ["shop", "order", id],
    queryFn: () => apiFetch<{ order: OrderDetailDTO }>(`/api/v1/shop/orders/${id}`),
    enabled: Boolean(id),
    refetchInterval: polling ? 4000 : false,
  });

  const order = orderQuery.data?.order;

  useEffect(() => {
    if (!order || hydrated) return;
    setCustomerName(order.customerName || "");
    setCustomerPhone(order.customerPhone || "");
    setMpesaPhone(order.customerPhone || "");
    setShippingAddress(order.shippingAddress || "");
    if (order.deliveryMethod === "PICKUP") setDeliveryMethod("PICKUP");
    setDeliveryNotes(order.deliveryNotes || "");
    setHydrated(true);
  }, [order, hydrated]);

  useEffect(() => {
    if (order && ["PAID", "PROCESSING", "FULFILLED"].includes(order.status)) {
      setPolling(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["shop", "orders"] });
    }
  }, [order, queryClient]);

  const payMutation = useMutation({
    mutationFn: async () => {
      if (!order) throw new Error("Order not loaded");

      await apiFetch(`/api/v1/shop/orders/${order.id}`, {
        method: "PATCH",
        body: {
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress:
            deliveryMethod === "PICKUP"
              ? "Skrach Art Studio Pickup"
              : shippingAddress.trim(),
          deliveryMethod,
          deliveryNotes: deliveryNotes.trim(),
        },
      });

      return apiFetch<PaymentInitResponse>("/api/v1/payments/checkout", {
        method: "POST",
        body: {
          orderId: order.id,
          method: paymentMethod,
          ...(paymentMethod === "MPESA" ? { phone: mpesaPhone.trim() || customerPhone.trim() } : {}),
        },
      });
    },
    onSuccess: async (res) => {
      setStatusMessage(
        res.message ||
          (paymentMethod === "MPESA"
            ? "Check your phone for the M-Pesa STK prompt to enter your PIN."
            : "Complete your card payment in the secure browser window.")
      );
      setPolling(true);
      if (paymentMethod === "CARD" && res.checkoutUrl) {
        await WebBrowser.openBrowserAsync(res.checkoutUrl);
        void orderQuery.refetch();
      }
    },
    onError: (err) => {
      Alert.alert(
        "Payment Notice",
        err instanceof ApiError ? err.message : "Could not initiate payment."
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/shop/orders/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["shop", "orders"] });
      router.replace("/orders");
    },
  });

  const handlePay = () => {
    if (!customerName.trim()) {
      Alert.alert("Missing Details", "Please enter your full name.");
      return;
    }
    if (deliveryMethod === "DELIVERY" && !shippingAddress.trim()) {
      Alert.alert("Missing Address", "Please enter a delivery address or select Studio Pickup.");
      return;
    }
    if (paymentMethod === "MPESA" && !(mpesaPhone.trim() || customerPhone.trim())) {
      Alert.alert("Missing M-Pesa Phone", "Enter your Kenyan M-Pesa phone number (07XXXXXXXX).");
      return;
    }
    payMutation.mutate();
  };

  if (orderQuery.isLoading) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Skeleton height={120} borderRadius={Radii.lg} />
        <Skeleton height={220} borderRadius={Radii.lg} />
      </ScrollView>
    );
  }

  if (!order) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState title="Order not found" description="This checkout session has expired." />
      </View>
    );
  }

  if (["PAID", "PROCESSING", "FULFILLED"].includes(order.status)) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Card style={styles.successCard}>
          <View style={[styles.successCircle, { backgroundColor: colors.successSoft }]}>
            <CheckCircle2 size={38} color={colors.success} />
          </View>
          <Text style={[styles.successTitle, { color: colors.foreground }]}>
            Payment Confirmed!
          </Text>
          <Text style={[styles.successSub, { color: colors.mutedForeground }]}>
            Order {order.orderNumber} has been paid ({formatMoney(order.totalCents, order.currency)}).
          </Text>
          <Button
            title="View My Orders"
            variant="primary"
            fullWidth
            onPress={() => router.replace("/orders")}
          />
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* Order Summary */}
      <Card style={{ gap: 8 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Order {order.orderNumber}
          </Text>
          <Badge label={order.status.replace("_", " ")} variant="warning" />
        </View>
        {order.items.map((item) => (
          <View key={item.id} style={styles.rowBetween}>
            <Text style={[styles.itemLine, { color: colors.mutedForeground }]} numberOfLines={1}>
              {item.quantity}x {item.productTitle} ({item.variantLabel})
            </Text>
            <Text style={[styles.itemAmt, { color: colors.foreground }]}>
              {formatMoney(item.lineTotalCents, item.currency)}
            </Text>
          </View>
        ))}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.rowBetween}>
          <Text style={[styles.totalLabel, { color: colors.foreground }]}>Total Due</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>
            {formatMoney(order.totalCents, order.currency)}
          </Text>
        </View>
      </Card>

      {/* Delivery Details */}
      <Card style={{ gap: 12 }}>
        <View style={styles.headingRow}>
          <Truck size={17} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Delivery Details
          </Text>
        </View>

        <View style={styles.toggleRow}>
          {(["DELIVERY", "PICKUP"] as const).map((m) => {
            const active = deliveryMethod === m;
            return (
              <Pressable
                key={m}
                onPress={() => setDeliveryMethod(m)}
                style={[
                  styles.methodChip,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.methodChipText,
                    { color: active ? colors.primary : colors.foreground },
                  ]}
                >
                  {m === "DELIVERY" ? "Doorstep Delivery" : "Studio Pickup"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Input
          label="Full Name"
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Recipient full name"
        />
        <Input
          label="Contact Phone"
          value={customerPhone}
          onChangeText={setCustomerPhone}
          placeholder="07XXXXXXXX"
          keyboardType="phone-pad"
        />
        {deliveryMethod === "DELIVERY" ? (
          <Input
            label="Delivery Address"
            value={shippingAddress}
            onChangeText={setShippingAddress}
            placeholder="Street, estate, city / Nairobi"
          />
        ) : null}
        <Input
          label="Delivery Notes (Optional)"
          value={deliveryNotes}
          onChangeText={setDeliveryNotes}
          placeholder="Gate code or preferred time"
        />
      </Card>

      {/* Payment Method */}
      <Card style={{ gap: 12 }}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Payment Method
        </Text>

        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => setPaymentMethod("MPESA")}
            style={[
              styles.methodChip,
              {
                backgroundColor:
                  paymentMethod === "MPESA" ? "rgba(74, 184, 62, 0.14)" : colors.muted,
                borderColor: paymentMethod === "MPESA" ? colors.mpesa : colors.border,
              },
            ]}
          >
            <Smartphone
              size={15}
              color={paymentMethod === "MPESA" ? colors.mpesa : colors.foreground}
            />
            <Text
              style={[
                styles.methodChipText,
                { color: paymentMethod === "MPESA" ? colors.mpesa : colors.foreground },
              ]}
            >
              M-Pesa STK
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setPaymentMethod("CARD")}
            style={[
              styles.methodChip,
              {
                backgroundColor:
                  paymentMethod === "CARD" ? colors.primarySoft : colors.muted,
                borderColor: paymentMethod === "CARD" ? colors.primary : colors.border,
              },
            ]}
          >
            <CreditCard
              size={15}
              color={paymentMethod === "CARD" ? colors.primary : colors.foreground}
            />
            <Text
              style={[
                styles.methodChipText,
                { color: paymentMethod === "CARD" ? colors.primary : colors.foreground },
              ]}
            >
              Card
            </Text>
          </Pressable>
        </View>

        {paymentMethod === "MPESA" ? (
          <Input
            label="M-Pesa Phone Number"
            value={mpesaPhone}
            onChangeText={setMpesaPhone}
            placeholder="07XXXXXXXX or 2547XXXXXXXX"
            keyboardType="phone-pad"
          />
        ) : null}

        {polling ? (
          <View style={[styles.pollBanner, { backgroundColor: colors.secondarySoft }]}>
            <ActivityIndicator size="small" color={colors.secondary} />
            <Text style={[styles.pollText, { color: colors.secondary }]}>
              {statusMessage || "Awaiting payment confirmation..."}
            </Text>
          </View>
        ) : null}

        <Button
          title={
            paymentMethod === "MPESA"
              ? `Pay ${formatMoney(order.totalCents, order.currency)} via M-Pesa`
              : `Pay ${formatMoney(order.totalCents, order.currency)} by Card`
          }
          variant={paymentMethod === "MPESA" ? "mpesa" : "primary"}
          size="lg"
          fullWidth
          loading={payMutation.isPending}
          onPress={handlePay}
        />

        <Button
          title="Cancel Pending Order"
          variant="ghost"
          size="sm"
          loading={cancelMutation.isPending}
          onPress={() =>
            Alert.alert("Cancel Order?", "Reserved stock will be released back to SkrachShop.", [
              { text: "Keep Order", style: "cancel" },
              {
                text: "Cancel Order",
                style: "destructive",
                onPress: () => cancelMutation.mutate(),
              },
            ])
          }
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 42,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: "800",
  },
  itemLine: {
    flex: 1,
    fontSize: 13,
  },
  itemAmt: {
    fontSize: 13,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: "800",
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  toggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  methodChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1.5,
  },
  methodChipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  pollBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
  },
  pollText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
  },
  successCard: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 28,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    fontSize: 21,
    fontWeight: "800",
  },
  successSub: {
    fontSize: 14,
    textAlign: "center",
  },
});
