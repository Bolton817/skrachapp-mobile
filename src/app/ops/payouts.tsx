import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Check, DollarSign, Phone, SlidersHorizontal, X } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

type PayoutStatus = "PENDING" | "PAID" | "REJECTED" | "ALL";

interface WithdrawalDTO {
  id: string;
  amountCents: number;
  currency: string;
  destinationPhone: string | null;
  status: string;
  adminNotes: string | null;
  createdAt: string;
  wallet?: { user?: { name?: string; email?: string } | null } | null;
}

interface CommerceConfigDTO {
  commissionBps?: number | null;
  defaultDeliveryFeeCents?: number | null;
  freeDeliveryThresholdCents?: number | null;
}

function PayoutsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { role } = useAppSession();

  const [status, setStatus] = useState<PayoutStatus>("PENDING");
  const [decisionTarget, setDecisionTarget] = useState<{
    item: WithdrawalDTO;
    action: "approve" | "reject";
  } | null>(null);
  const [notes, setNotes] = useState("");

  const withdrawalsQuery = useQuery({
    queryKey: ["ops", "payouts", status],
    queryFn: () =>
      apiFetch<{ requests: WithdrawalDTO[] }>(
        `/api/v1/admin/finance/withdrawals?status=${status}`
      ),
  });

  const configQuery = useQuery({
    queryKey: ["ops", "commerce", "config"],
    queryFn: () => apiFetch<{ config: CommerceConfigDTO }>("/api/v1/admin/commerce/config"),
  });

  const decisionMutation = useMutation({
    mutationFn: ({
      id,
      action,
      adminNotes,
    }: {
      id: string;
      action: "approve" | "reject";
      adminNotes?: string;
    }) =>
      apiFetch(`/api/v1/admin/finance/withdrawals/${id}/${action}`, {
        method: "POST",
        body: adminNotes ? { adminNotes } : {},
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDecisionTarget(null);
      setNotes("");
      void queryClient.invalidateQueries({ queryKey: ["ops", "payouts"] });
    },
    onError: (err) => {
      Alert.alert(
        "Payout Action Failed",
        err instanceof ApiError ? err.message : "Could not process withdrawal."
      );
    },
  });

  const requests = withdrawalsQuery.data?.requests ?? [];
  const config = configQuery.data?.config;
  const tabs: PayoutStatus[] = ["PENDING", "PAID", "REJECTED", "ALL"];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={withdrawalsQuery.isRefetching}
          onRefresh={() => {
            void Promise.all([withdrawalsQuery.refetch(), configQuery.refetch()]);
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={[styles.heading, { color: colors.foreground }]}>Payouts &amp; Finances</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Review creator M-Pesa withdrawal requests and commerce fee settings.
        </Text>
      </View>

      {config ? (
        <Card style={styles.configCard}>
          <View style={styles.configHeader}>
            <SlidersHorizontal size={15} color={colors.secondary} />
            <Text style={[styles.configTitle, { color: colors.foreground }]}>
              Platform Commerce Terms
            </Text>
            {role === "ADMIN" ? <Badge label="ADMIN" variant="primary" /> : null}
          </View>
          <View style={styles.configRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>Commission</Text>
              <Text style={[styles.configVal, { color: colors.foreground }]}>
                {typeof config.commissionBps === "number"
                  ? `${(config.commissionBps / 100).toFixed(1)}%`
                  : "Default"}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>Delivery Fee</Text>
              <Text style={[styles.configVal, { color: colors.foreground }]}>
                {typeof config.defaultDeliveryFeeCents === "number"
                  ? formatMoney(config.defaultDeliveryFeeCents, "KES")
                  : "Default"}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>Free Delivery</Text>
              <Text style={[styles.configVal, { color: colors.foreground }]}>
                {typeof config.freeDeliveryThresholdCents === "number"
                  ? formatMoney(config.freeDeliveryThresholdCents, "KES")
                  : "None"}
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => {
          const active = status === t;
          return (
            <Pressable
              key={t}
              onPress={() => setStatus(t)}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                {t}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {withdrawalsQuery.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={120} borderRadius={Radii.xl} />
          <Skeleton height={120} borderRadius={Radii.xl} />
        </View>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<DollarSign size={24} color={colors.secondary} />}
          title={`No ${status.toLowerCase()} payouts`}
          description="Creator withdrawal requests matching this filter will appear here."
        />
      ) : (
        requests.map((req) => (
          <Card key={req.id} style={styles.card}>
            <View style={styles.titleRow}>
              <Text style={[styles.amount, { color: colors.foreground }]}>
                {formatMoney(req.amountCents, req.currency)}
              </Text>
              <Badge
                label={req.status}
                variant={
                  req.status === "PAID" || req.status === "APPROVED"
                    ? "success"
                    : req.status === "REJECTED"
                      ? "destructive"
                      : "warning"
                }
              />
            </View>
            <Text style={[styles.artistName, { color: colors.foreground }]}>
              {req.wallet?.user?.name || "Artist"}{" "}
              <Text style={{ fontWeight: "400", color: colors.mutedForeground }}>
                ({req.wallet?.user?.email || "No email"})
              </Text>
            </Text>
            <View style={styles.phoneRow}>
              <Phone size={12} color={colors.mutedForeground} />
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                M-Pesa: {req.destinationPhone || "Not provided"} ·{" "}
                {formatShortDate(req.createdAt).day} {formatShortDate(req.createdAt).month}
              </Text>
            </View>
            {req.adminNotes ? (
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                Notes: {req.adminNotes}
              </Text>
            ) : null}

            {req.status === "PENDING" ? (
              <View style={styles.actions}>
                <Button
                  title="Approve Payout"
                  variant="mpesa"
                  size="sm"
                  onPress={() => {
                    setDecisionTarget({ item: req, action: "approve" });
                    setNotes("");
                  }}
                  leftIcon={<Check size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Reject"
                  variant="destructive"
                  size="sm"
                  onPress={() => {
                    setDecisionTarget({ item: req, action: "reject" });
                    setNotes("");
                  }}
                  leftIcon={<X size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}

      <Modal
        visible={Boolean(decisionTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDecisionTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {decisionTarget?.action === "approve" ? "Approve Withdrawal" : "Reject Withdrawal"}
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>
              {decisionTarget
                ? `${formatMoney(decisionTarget.item.amountCents, decisionTarget.item.currency)} to ${decisionTarget.item.destinationPhone || "M-Pesa"}`
                : ""}
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional admin notes or M-Pesa transaction ref..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={3}
              style={[
                styles.reasonInput,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
            <View style={styles.actions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setDecisionTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title={decisionTarget?.action === "approve" ? "Confirm Payout" : "Confirm Reject"}
                variant={decisionTarget?.action === "approve" ? "mpesa" : "destructive"}
                size="sm"
                loading={decisionMutation.isPending}
                onPress={() => {
                  if (!decisionTarget) return;
                  decisionMutation.mutate({
                    id: decisionTarget.item.id,
                    action: decisionTarget.action,
                    adminNotes: notes.trim() || undefined,
                  });
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsPayoutsScreen() {
  return (
    <OperationsPinGuard>
      <PayoutsBody />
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
  configCard: {
    padding: 13,
    gap: 10,
  },
  configHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  configTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "800",
  },
  configRow: {
    flexDirection: "row",
    gap: 8,
  },
  configVal: {
    fontSize: 14,
    fontWeight: "800",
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
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    padding: 14,
    gap: 7,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  amount: {
    fontSize: 17,
    fontWeight: "800",
  },
  artistName: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  meta: {
    fontSize: 12,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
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
    fontSize: 16.5,
    fontWeight: "800",
  },
  reasonInput: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 11,
    minHeight: 84,
    textAlignVertical: "top",
    fontSize: 13.5,
  },
});
