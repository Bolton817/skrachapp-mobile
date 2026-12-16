import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Activity, Plus, XCircle } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Badge, Button, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

interface SubscriptionDTO {
  id: string;
  status: string;
  currentPeriodEnd?: string | null;
  createdAt: string;
  user?: { name?: string; email?: string; image?: string | null } | null;
}

function SubscriptionsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [grantOpen, setGrantOpen] = useState(false);
  const [grantEmail, setGrantEmail] = useState("");

  const query = useQuery({
    queryKey: ["ops", "subscriptions"],
    queryFn: () =>
      apiFetch<{ subscriptions: SubscriptionDTO[] }>("/api/v1/admin/subscriptions"),
  });

  const grantMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/admin/subscriptions/grant", {
        method: "POST",
        body: { userEmail: grantEmail.trim().toLowerCase() },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setGrantOpen(false);
      setGrantEmail("");
      void queryClient.invalidateQueries({ queryKey: ["ops", "subscriptions"] });
    },
    onError: (err) => {
      Alert.alert("Grant Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/subscriptions/${id}/cancel`, { method: "POST" }),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "subscriptions"] });
    },
    onError: (err) => {
      Alert.alert("Cancel Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const subscriptions = query.data?.subscriptions ?? [];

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
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: colors.foreground }]}>Subscriptions</Text>
          <Text style={[styles.sub, { color: colors.mutedForeground }]}>
            Manage ad-free premium memberships and issue manual grants.
          </Text>
        </View>
        <Button
          title="Grant"
          variant="primary"
          size="sm"
          onPress={() => setGrantOpen(true)}
          leftIcon={<Plus size={14} color="#FFFFFF" />}
        />
      </View>

      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={90} borderRadius={Radii.xl} />
          <Skeleton height={90} borderRadius={Radii.xl} />
        </View>
      ) : subscriptions.length === 0 ? (
        <EmptyState
          icon={<Activity size={24} color={colors.primary} />}
          title="No subscriptions yet"
          description="Tap Grant to manually enable a 1-month ad-free premium pass."
        />
      ) : (
        subscriptions.map((sub) => (
          <Card key={sub.id} style={styles.card}>
            <View style={styles.row}>
              <Avatar
                uri={sub.user?.image}
                name={sub.user?.name || "Member"}
                size={40}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
                    {sub.user?.name || "Member"}
                  </Text>
                  <Badge
                    label={sub.status}
                    variant={sub.status === "ACTIVE" ? "success" : "outline"}
                  />
                </View>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {sub.user?.email || ""}
                </Text>
                {sub.currentPeriodEnd ? (
                  <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                    Valid through {formatShortDate(sub.currentPeriodEnd).day}{" "}
                    {formatShortDate(sub.currentPeriodEnd).month}
                  </Text>
                ) : null}
              </View>
            </View>
            {sub.status === "ACTIVE" ? (
              <Button
                title="Cancel Subscription"
                variant="outline"
                size="sm"
                loading={cancelMutation.isPending}
                onPress={() => {
                  Alert.alert(
                    "Cancel Subscription",
                    `Cancel premium membership for ${sub.user?.name || "this member"}?`,
                    [
                      { text: "Keep Active", style: "cancel" },
                      {
                        text: "Cancel Membership",
                        style: "destructive",
                        onPress: () => cancelMutation.mutate(sub.id),
                      },
                    ]
                  );
                }}
                leftIcon={<XCircle size={14} color={colors.destructive} />}
                style={{ marginTop: 4 }}
              />
            ) : null}
          </Card>
        ))
      )}

      <Modal
        visible={grantOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGrantOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Manual Premium Grant
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>
              Enter an existing member&apos;s email address to grant 1 month of active membership.
            </Text>
            <Input
              label="Member Email"
              value={grantEmail}
              onChangeText={setGrantEmail}
              placeholder="member@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setGrantOpen(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Grant 1 Month"
                variant="primary"
                size="sm"
                loading={grantMutation.isPending}
                disabled={!grantEmail.includes("@")}
                onPress={() => grantMutation.mutate()}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsSubscriptionsScreen() {
  return (
    <OperationsPinGuard>
      <SubscriptionsBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  card: {
    padding: 13,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "800",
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
    fontSize: 16.5,
    fontWeight: "800",
  },
  modalActions: {
    flexDirection: "row",
    gap: 8,
  },
});
