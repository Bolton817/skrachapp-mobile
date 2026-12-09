import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Check, X } from "lucide-react-native";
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
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

type QueueTab = "ARTWORKS" | "PRODUCTS" | "APPLICATIONS" | "PAYOUTS";

function ModerationBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const [tab, setTab] = useState<QueueTab>("ARTWORKS");

  const mediaQuery = useQuery({
    queryKey: ["ops", "mod", "media"],
    queryFn: () =>
      apiFetch<{
        media: Array<{
          id: string;
          title: string | null;
          type: string;
          mediaUrl: string;
          description: string;
          author?: { name?: string };
        }>;
      }>("/api/v1/admin/content/media?status=PENDING"),
    enabled: tab === "ARTWORKS",
  });

  const productsQuery = useQuery({
    queryKey: ["ops", "mod", "products"],
    queryFn: () =>
      apiFetch<{
        products: Array<{
          id: string;
          title: string;
          basePriceCents: number;
          currency: string;
          media?: Array<{ url: string }>;
          seller?: { name?: string };
        }>;
      }>("/api/v1/admin/products?status=PENDING"),
    enabled: tab === "PRODUCTS",
  });

  const appsQuery = useQuery({
    queryKey: ["ops", "mod", "applications"],
    queryFn: () =>
      apiFetch<{
        applications: Array<{
          id: string;
          fullName: string;
          nickname: string;
          profilePicture: string;
          bio: string;
          status: string;
        }>;
      }>("/api/v1/admin/artist-applications"),
    enabled: tab === "APPLICATIONS",
  });

  const payoutsQuery = useQuery({
    queryKey: ["ops", "mod", "payouts"],
    queryFn: () =>
      apiFetch<{
        requests: Array<{
          id: string;
          amountCents: number;
          currency: string;
          destinationPhone: string | null;
          wallet?: { user?: { name?: string } };
        }>;
      }>("/api/v1/admin/finance/withdrawals?status=PENDING"),
    enabled: tab === "PAYOUTS",
  });

  const actionMutation = useMutation({
    mutationFn: async (params: { path: string; method: "POST" | "PATCH"; body?: unknown }) =>
      apiFetch(params.path, { method: params.method, body: params.body }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "mod"] });
    },
    onError: (err) => {
      Alert.alert("Action Failed", err instanceof ApiError ? err.message : "Permission or server error.");
    },
  });

  const pendingApps = (appsQuery.data?.applications ?? []).filter((a) => a.status === "PENDING");

  const activeLoading =
    (tab === "ARTWORKS" && mediaQuery.isLoading) ||
    (tab === "PRODUCTS" && productsQuery.isLoading) ||
    (tab === "APPLICATIONS" && appsQuery.isLoading) ||
    (tab === "PAYOUTS" && payoutsQuery.isLoading);

  const onRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["ops", "mod"] });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {(["ARTWORKS", "PRODUCTS", "APPLICATIONS", "PAYOUTS"] as const).map((t) => {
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
      </ScrollView>

      {activeLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={120} borderRadius={Radii.lg} />
          <Skeleton height={120} borderRadius={Radii.lg} />
        </View>
      ) : tab === "ARTWORKS" ? (
        (mediaQuery.data?.media ?? []).length === 0 ? (
          <EmptyState title="Artwork queue is clear" description="No pending artworks to review." />
        ) : (
          (mediaQuery.data?.media ?? []).map((art) => (
            <Card key={art.id} style={styles.card}>
              <View style={styles.row}>
                <Image
                  source={{
                    uri:
                      (art.type === "VIDEO"
                        ? getVideoPosterUrl(art.mediaUrl, 200)
                        : optimizeImageUrl(art.mediaUrl, { width: 200 })) ?? undefined,
                  }}
                  style={[styles.thumb, { backgroundColor: colors.muted }]}
                  contentFit="cover"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {art.title || "Untitled Artwork"}
                  </Text>
                  <Text style={[styles.sub, { color: colors.mutedForeground }]} numberOfLines={2}>
                    By {art.author?.name || "Creator"} · {art.description}
                  </Text>
                </View>
              </View>
              <View style={styles.btnRow}>
                <Button
                  title="Approve Live"
                  variant="secondary"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/media/${art.id}/moderate`,
                      method: "POST",
                      body: { status: "LIVE" },
                    })
                  }
                  leftIcon={<Check size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Reject"
                  variant="destructive"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/media/${art.id}/moderate`,
                      method: "POST",
                      body: { status: "REJECTED" },
                    })
                  }
                  leftIcon={<X size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ))
        )
      ) : tab === "PRODUCTS" ? (
        (productsQuery.data?.products ?? []).length === 0 ? (
          <EmptyState title="Product queue is clear" description="No pending SkrachShop listings." />
        ) : (
          (productsQuery.data?.products ?? []).map((p) => (
            <Card key={p.id} style={styles.card}>
              <View style={styles.row}>
                <Image
                  source={{ uri: optimizeImageUrl(p.media?.[0]?.url, { width: 200 }) ?? undefined }}
                  style={[styles.thumb, { backgroundColor: colors.muted }]}
                  contentFit="cover"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {p.title}
                  </Text>
                  <Text style={[styles.sub, { color: colors.primary }]}>
                    {formatMoney(p.basePriceCents, p.currency)}
                  </Text>
                  <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                    Seller: {p.seller?.name || "Artist"}
                  </Text>
                </View>
              </View>
              <View style={styles.btnRow}>
                <Button
                  title="Approve & Publish"
                  variant="secondary"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/admin/products/${p.id}/approve`,
                      method: "POST",
                    })
                  }
                  style={{ flex: 1 }}
                />
                <Button
                  title="Reject"
                  variant="destructive"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/admin/products/${p.id}/reject`,
                      method: "POST",
                      body: { reason: "Needs revisions to meet SkrachShop guidelines." },
                    })
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ))
        )
      ) : tab === "APPLICATIONS" ? (
        pendingApps.length === 0 ? (
          <EmptyState title="No pending artist applications" />
        ) : (
          pendingApps.map((app) => (
            <Card key={app.id} style={styles.card}>
              <View style={styles.row}>
                <Avatar uri={app.profilePicture} name={app.fullName} size={48} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.title, { color: colors.foreground }]}>{app.fullName}</Text>
                  <Badge label={`@${app.nickname}`} variant="primary" />
                  <Text style={[styles.sub, { color: colors.mutedForeground }]} numberOfLines={3}>
                    {app.bio}
                  </Text>
                </View>
              </View>
              <View style={styles.btnRow}>
                <Button
                  title="Approve Artist"
                  variant="secondary"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/admin/artist-applications/${app.id}`,
                      method: "PATCH",
                      body: { action: "APPROVE" },
                    })
                  }
                  style={{ flex: 1 }}
                />
                <Button
                  title="Decline"
                  variant="destructive"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/admin/artist-applications/${app.id}`,
                      method: "PATCH",
                      body: { action: "DECLINE" },
                    })
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ))
        )
      ) : (payoutsQuery.data?.requests ?? []).length === 0 ? (
        <EmptyState title="No pending withdrawal requests" />
      ) : (
        (payoutsQuery.data?.requests ?? []).map((req) => (
          <Card key={req.id} style={styles.card}>
            <View style={{ gap: 4 }}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {formatMoney(req.amountCents, req.currency)} · {req.wallet?.user?.name || "Artist"}
              </Text>
              <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                Destination M-Pesa: {req.destinationPhone || "Not provided"}
              </Text>
            </View>
            <View style={styles.btnRow}>
              <Button
                title="Approve Payout"
                variant="mpesa"
                size="sm"
                loading={actionMutation.isPending}
                onPress={() =>
                  actionMutation.mutate({
                    path: `/api/v1/admin/finance/withdrawals/${req.id}/approve`,
                    method: "POST",
                  })
                }
                style={{ flex: 1 }}
              />
              <Button
                title="Reject"
                variant="destructive"
                size="sm"
                loading={actionMutation.isPending}
                onPress={() =>
                  actionMutation.mutate({
                    path: `/api/v1/admin/finance/withdrawals/${req.id}/reject`,
                    method: "POST",
                    body: { adminNotes: "Declined via mobile moderation." },
                  })
                }
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

export default function OpsModerationScreen() {
  return (
    <OperationsPinGuard>
      <ModerationBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: 12,
    paddingBottom: 40,
  },
  tabs: {
    gap: 8,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "800",
  },
  card: {
    gap: 12,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: Radii.md,
  },
  title: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  sub: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  btnRow: {
    flexDirection: "row",
    gap: 8,
  },
});
