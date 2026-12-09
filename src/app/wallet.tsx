import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { ArrowDownLeft, ArrowUpRight, Smartphone, Wallet } from "lucide-react-native";
import React, { useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  type BadgeVariant,
} from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

interface WalletResponse {
  wallet: {
    id: string;
    balanceCents: number;
    pendingBalanceCents: number;
    currency: string;
    transactions: Array<{
      id: string;
      amountCents: number;
      type: "EARNING" | "WITHDRAWAL" | "REFUND" | "ADJUSTMENT";
      status: string;
      description: string | null;
      createdAt: string;
    }>;
    withdrawals: Array<{
      id: string;
      amountCents: number;
      destinationPhone: string | null;
      status: string;
      createdAt: string;
    }>;
  };
}

function withdrawalBadge(status: string): BadgeVariant {
  if (status === "PROCESSED" || status === "APPROVED") return "success";
  if (status === "PENDING") return "warning";
  return "destructive";
}

export default function ArtistWalletScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amountKes, setAmountKes] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("");

  const query = useQuery({
    queryKey: ["finance", "wallet"],
    queryFn: () => apiFetch<WalletResponse>("/api/v1/finance/wallet"),
  });

  const withdrawMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/finance/withdrawals", {
        method: "POST",
        body: {
          amountCents: Math.round(Number(amountKes) * 100),
          destinationPhone: mpesaPhone.trim(),
        },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setWithdrawOpen(false);
      setAmountKes("");
      void queryClient.invalidateQueries({ queryKey: ["finance", "wallet"] });
      Alert.alert("Withdrawal Requested", "Your M-Pesa payout request is pending approval.");
    },
    onError: (err) => {
      Alert.alert(
        "Withdrawal Error",
        err instanceof ApiError ? err.message : "Could not submit withdrawal."
      );
    },
  });

  const wallet = query.data?.wallet;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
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
            <Skeleton height={140} borderRadius={Radii.xl} />
            <Skeleton height={160} borderRadius={Radii.lg} />
          </View>
        ) : !wallet ? (
          <EmptyState
            icon={<Wallet size={24} color={colors.primary} />}
            title="Artist Wallet Unavailable"
            description="Wallet access is available to approved Artist accounts."
          />
        ) : (
          <>
            <Card style={styles.balanceCard}>
              <Text style={[styles.balLabel, { color: colors.mutedForeground }]}>
                Available Balance
              </Text>
              <Text style={[styles.balValue, { color: colors.foreground }]}>
                {formatMoney(wallet.balanceCents, wallet.currency)}
              </Text>
              <Text style={[styles.pendingText, { color: colors.mutedForeground }]}>
                Pending Settlement: {formatMoney(wallet.pendingBalanceCents, wallet.currency)}
              </Text>

              <Button
                title="Withdraw to M-Pesa"
                variant="mpesa"
                size="lg"
                fullWidth
                disabled={wallet.balanceCents <= 0}
                onPress={() => setWithdrawOpen(true)}
                leftIcon={<Smartphone size={16} color="#FFFFFF" />}
                style={{ marginTop: 8 }}
              />
            </Card>

            {wallet.withdrawals.length > 0 ? (
              <Card style={{ gap: 10 }}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  Withdrawal Requests
                </Text>
                {wallet.withdrawals.slice(0, 6).map((w) => (
                  <View key={w.id} style={styles.txRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.txTitle, { color: colors.foreground }]}>
                        {formatMoney(w.amountCents, wallet.currency)}
                      </Text>
                      <Text style={[styles.txSub, { color: colors.mutedForeground }]}>
                        {w.destinationPhone || "M-Pesa"} · {formatShortDate(w.createdAt).full}
                      </Text>
                    </View>
                    <Badge label={w.status} variant={withdrawalBadge(w.status)} />
                  </View>
                ))}
              </Card>
            ) : null}

            <Card style={{ gap: 10 }}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Ledger Transactions
              </Text>
              {wallet.transactions.length === 0 ? (
                <Text style={[styles.txSub, { color: colors.mutedForeground }]}>
                  No earnings or payouts recorded yet.
                </Text>
              ) : (
                wallet.transactions.slice(0, 15).map((tx) => {
                  const isCredit = tx.type === "EARNING";
                  return (
                    <View key={tx.id} style={styles.txRow}>
                      <View
                        style={[
                          styles.txIcon,
                          {
                            backgroundColor: isCredit
                              ? colors.successSoft
                              : colors.primarySoft,
                          },
                        ]}
                      >
                        {isCredit ? (
                          <ArrowDownLeft size={15} color={colors.success} />
                        ) : (
                          <ArrowUpRight size={15} color={colors.primary} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={[styles.txTitle, { color: colors.foreground }]}
                        >
                          {tx.description || tx.type}
                        </Text>
                        <Text style={[styles.txSub, { color: colors.mutedForeground }]}>
                          {formatShortDate(tx.createdAt).full} · {tx.status}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.txAmt,
                          { color: isCredit ? colors.success : colors.foreground },
                        ]}
                      >
                        {isCredit ? "+" : "-"}
                        {formatMoney(Math.abs(tx.amountCents), wallet.currency)}
                      </Text>
                    </View>
                  );
                })
              )}
            </Card>
          </>
        )}
      </ScrollView>

      <BottomSheetModal
        visible={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Withdraw to M-Pesa"
      >
        <View style={{ gap: 14 }}>
          <Input
            label="Amount (KES)"
            value={amountKes}
            onChangeText={(t) => setAmountKes(t.replace(/[^\d.]/g, ""))}
            keyboardType="decimal-pad"
            placeholder="e.g. 1500"
          />
          <Input
            label="M-Pesa Phone Number"
            value={mpesaPhone}
            onChangeText={setMpesaPhone}
            keyboardType="phone-pad"
            placeholder="07XXXXXXXX or 2547XXXXXXXX"
          />
          <Button
            title="Submit Withdrawal Request"
            variant="mpesa"
            size="lg"
            fullWidth
            loading={withdrawMutation.isPending}
            onPress={() => {
              const num = Number(amountKes);
              if (!Number.isFinite(num) || num <= 0) {
                Alert.alert("Invalid Amount", "Enter a valid amount in KES.");
                return;
              }
              if (!mpesaPhone.trim()) {
                Alert.alert("Missing Phone", "Enter your M-Pesa destination number.");
                return;
              }
              withdrawMutation.mutate();
            }}
          />
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  balanceCard: {
    gap: 6,
  },
  balLabel: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  balValue: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  pendingText: {
    fontSize: 12.5,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    marginBottom: 4,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  txTitle: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  txSub: {
    fontSize: 11.5,
  },
  txAmt: {
    fontSize: 13.5,
    fontWeight: "800",
  },
});
