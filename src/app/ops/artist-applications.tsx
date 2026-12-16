import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Check, MapPin, Palette, Search, X } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

type AppStatus = "PENDING" | "APPROVED" | "DECLINED" | "ALL";

interface ArtistApplicationDTO {
  id: string;
  fullName: string;
  nickname: string;
  profilePicture: string | null;
  bio: string;
  county?: string | null;
  country?: string | null;
  interests?: string[];
  status: string;
  createdAt: string;
  user?: { email?: string; name?: string } | null;
}

interface ApplicationsResponse {
  applications: ArtistApplicationDTO[];
  stats?: { total: number; pending: number; approved: number; declined: number };
}

function ArtistApplicationsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [status, setStatus] = useState<AppStatus>("PENDING");
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: ["ops", "artist-applications", status, search.trim()],
    queryFn: () => {
      const qs = new URLSearchParams({ status });
      if (search.trim()) qs.set("search", search.trim());
      return apiFetch<ApplicationsResponse>(`/api/v1/admin/artist-applications?${qs.toString()}`);
    },
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "APPROVE" | "DECLINE" }) =>
      apiFetch(`/api/v1/admin/artist-applications/${id}`, {
        method: "PATCH",
        body: { action },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "artist-applications"] });
    },
    onError: (err) => {
      Alert.alert(
        "Review Failed",
        err instanceof ApiError ? err.message : "Could not process application."
      );
    },
  });

  const applications = query.data?.applications ?? [];
  const stats = query.data?.stats;

  const tabs: Array<{ key: AppStatus; count?: number }> = [
    { key: "PENDING", count: stats?.pending },
    { key: "APPROVED", count: stats?.approved },
    { key: "DECLINED", count: stats?.declined },
    { key: "ALL", count: stats?.total },
  ];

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
        <Text style={[styles.heading, { color: colors.foreground }]}>Artist Applications</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Review, verify, and approve creator onboarding applications.
        </Text>
      </View>

      <View
        style={[
          styles.searchWrap,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Search size={15} color={colors.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search applicant name, handle, or email..."
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: colors.foreground }]}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => {
          const active = status === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setStatus(t.key)}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                {t.key}
                {typeof t.count === "number" ? ` (${t.count})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={150} borderRadius={Radii.xl} />
          <Skeleton height={150} borderRadius={Radii.xl} />
        </View>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={<Palette size={24} color={colors.primary} />}
          title="No applications found"
          description="Creator applications matching this filter will appear here."
        />
      ) : (
        applications.map((app) => (
          <Card key={app.id} style={styles.card}>
            <View style={styles.row}>
              <Avatar uri={app.profilePicture} name={app.fullName} size={48} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {app.fullName}
                  </Text>
                  <Badge
                    label={app.status}
                    variant={
                      app.status === "APPROVED"
                        ? "success"
                        : app.status === "DECLINED"
                          ? "destructive"
                          : "warning"
                    }
                  />
                </View>
                <Text style={[styles.handle, { color: colors.primary }]}>
                  @{app.nickname}
                  {app.user?.email ? ` · ${app.user.email}` : ""}
                </Text>
                {app.county || app.country ? (
                  <View style={styles.locRow}>
                    <MapPin size={12} color={colors.mutedForeground} />
                    <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                      {[app.county, app.country].filter(Boolean).join(", ")}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <Text style={[styles.bio, { color: colors.mutedForeground }]} numberOfLines={4}>
              {app.bio}
            </Text>

            {Array.isArray(app.interests) && app.interests.length > 0 ? (
              <View style={styles.tagsRow}>
                {app.interests.slice(0, 5).map((tag) => (
                  <Badge key={tag} label={tag} variant="outline" />
                ))}
              </View>
            ) : null}

            {app.status === "PENDING" ? (
              <View style={styles.actions}>
                <Button
                  title="Approve Artist"
                  variant="secondary"
                  size="sm"
                  loading={decideMutation.isPending}
                  onPress={() => decideMutation.mutate({ id: app.id, action: "APPROVE" })}
                  leftIcon={<Check size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Decline"
                  variant="destructive"
                  size="sm"
                  loading={decideMutation.isPending}
                  onPress={() => decideMutation.mutate({ id: app.id, action: "DECLINE" })}
                  leftIcon={<X size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
}

export default function OpsArtistApplicationsScreen() {
  return (
    <OperationsPinGuard>
      <ArtistApplicationsBody />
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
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
    gap: 10,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "800",
  },
  handle: {
    fontSize: 12,
    fontWeight: "600",
  },
  locRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  meta: {
    fontSize: 11.5,
  },
  bio: {
    fontSize: 13,
    lineHeight: 18,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
});
