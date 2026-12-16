import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Mail, Send, Trash2, Users } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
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
import { Radii, Spacing } from "@/theme/tokens";

type EmailsTab = "CAMPAIGNS" | "SUBSCRIBERS";

interface CampaignDTO {
  id: string;
  title: string;
  subject: string;
  type: string;
  status: string;
  sentCount: number;
  openCount: number;
}

interface SubscriberDTO {
  id: string;
  email: string;
  name?: string | null;
  status: string;
}

function EmailsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const [tab, setTab] = useState<EmailsTab>("CAMPAIGNS");

  const campaignsQuery = useQuery({
    queryKey: ["ops", "emails", "campaigns"],
    queryFn: () =>
      apiFetch<{
        campaigns: CampaignDTO[];
        subscribersCount: number;
        totals: { sentCount: number; openCount: number };
      }>("/api/v1/admin/emails"),
  });

  const subscribersQuery = useQuery({
    queryKey: ["ops", "emails", "subscribers"],
    queryFn: () =>
      apiFetch<{ subscribers: SubscriberDTO[] }>("/api/v1/admin/emails/subscribers"),
    enabled: tab === "SUBSCRIBERS",
  });

  const dispatchMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/emails/${id}/dispatch`, { method: "POST" }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert("Dispatched", "Campaign has been queued for delivery.");
      void queryClient.invalidateQueries({ queryKey: ["ops", "emails"] });
    },
    onError: (err) => {
      Alert.alert("Dispatch Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const deleteSubMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/emails/subscribers/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "emails"] });
    },
    onError: (err) => {
      Alert.alert("Remove Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const campaigns = campaignsQuery.data?.campaigns ?? [];
  const subscribers = subscribersQuery.data?.subscribers ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={campaignsQuery.isRefetching || subscribersQuery.isRefetching}
          onRefresh={() => {
            void campaignsQuery.refetch();
            if (tab === "SUBSCRIBERS") void subscribersQuery.refetch();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={[styles.heading, { color: colors.foreground }]}>
          Emails &amp; Newsletters
        </Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Monitor campaigns, dispatch drafts, and manage community subscribers.
        </Text>
      </View>

      {campaignsQuery.data ? (
        <View style={styles.statsRow}>
          <Card style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.foreground }]}>
              {campaignsQuery.data.subscribersCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Subscribers</Text>
          </Card>
          <Card style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.foreground }]}>
              {campaignsQuery.data.totals.sentCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Emails Sent</Text>
          </Card>
          <Card style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.foreground }]}>
              {campaignsQuery.data.totals.openCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Opens</Text>
          </Card>
        </View>
      ) : null}

      <View style={styles.tabs}>
        {(["CAMPAIGNS", "SUBSCRIBERS"] as const).map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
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
      </View>

      {tab === "CAMPAIGNS" ? (
        campaignsQuery.isLoading ? (
          <Skeleton height={110} borderRadius={Radii.xl} />
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={<Mail size={24} color={colors.primary} />}
            title="No email campaigns"
            description="Created and scheduled campaigns will appear here."
          />
        ) : (
          campaigns.map((c) => (
            <Card key={c.id} style={styles.card}>
              <View style={styles.titleRow}>
                <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                  {c.title}
                </Text>
                <Badge
                  label={c.status}
                  variant={c.status === "SENT" ? "success" : "outline"}
                />
              </View>
              <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={2}>
                Subject: {c.subject}
              </Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                {c.type} · Sent: {c.sentCount} · Opens: {c.openCount}
              </Text>
              {c.status === "DRAFT" || c.status === "SCHEDULED" ? (
                <Button
                  title="Dispatch Campaign"
                  variant="primary"
                  size="sm"
                  loading={dispatchMutation.isPending}
                  onPress={() => {
                    Alert.alert("Dispatch Campaign", `Send "${c.title}" to subscribers now?`, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Send Now", onPress: () => dispatchMutation.mutate(c.id) },
                    ]);
                  }}
                  leftIcon={<Send size={13} color="#FFFFFF" />}
                  style={{ marginTop: 4 }}
                />
              ) : null}
            </Card>
          ))
        )
      ) : subscribersQuery.isLoading ? (
        <Skeleton height={80} borderRadius={Radii.xl} />
      ) : subscribers.length === 0 ? (
        <EmptyState
          icon={<Users size={24} color={colors.primary} />}
          title="No subscribers"
          description="Newsletter subscribers will appear here."
        />
      ) : (
        subscribers.map((sub) => (
          <Card key={sub.id} style={styles.card}>
            <View style={styles.subRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                  {sub.email}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                  {sub.name || "Subscriber"} · {sub.status}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert("Remove Subscriber", `Remove ${sub.email}?`, [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Remove",
                      style: "destructive",
                      onPress: () => deleteSubMutation.mutate(sub.id),
                    },
                  ])
                }
                style={[styles.deleteBtn, { backgroundColor: colors.destructiveSoft }]}
              >
                <Trash2 size={15} color={colors.destructive} />
              </Pressable>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

export default function OpsEmailsScreen() {
  return (
    <OperationsPinGuard>
      <EmailsBody />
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
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statBox: {
    flex: 1,
    padding: 12,
    alignItems: "center",
  },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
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
    gap: 6,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
