import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { CalendarDays, MapPin, Trash2 } from "lucide-react-native";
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
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

type InitiativeTab = "WORKSHOPS" | "EVENTS" | "PROGRAMS";

interface InitiativeItem {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  date?: string | null;
  startDate?: string | null;
  status?: string | null;
}

interface InitiativesResponse {
  workshops: InitiativeItem[];
  events: InitiativeItem[];
  programs: InitiativeItem[];
}

function WorkshopsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const [tab, setTab] = useState<InitiativeTab>("WORKSHOPS");

  const query = useQuery({
    queryKey: ["ops", "initiatives"],
    queryFn: () => apiFetch<InitiativesResponse>("/api/v1/admin/content/workshops"),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ kind, id }: { kind: InitiativeTab; id: string }) => {
      const slug =
        kind === "WORKSHOPS" ? "workshops" : kind === "EVENTS" ? "events" : "programs";
      return apiFetch(`/api/v1/admin/content/${slug}/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "initiatives"] });
    },
    onError: (err) => {
      Alert.alert("Delete Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const workshops = query.data?.workshops ?? [];
  const events = query.data?.events ?? [];
  const programs = query.data?.programs ?? [];

  const activeItems =
    tab === "WORKSHOPS" ? workshops : tab === "EVENTS" ? events : programs;

  const confirmDelete = (item: InitiativeItem) => {
    Alert.alert("Delete Initiative", `Remove "${item.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteMutation.mutate({ kind: tab, id: item.id }),
      },
    ]);
  };

  const tabs: Array<{ key: InitiativeTab; label: string; count: number }> = [
    { key: "WORKSHOPS", label: "Workshops", count: workshops.length },
    { key: "EVENTS", label: "Events", count: events.length },
    { key: "PROGRAMS", label: "Programs", count: programs.length },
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
        <Text style={[styles.heading, { color: colors.foreground }]}>
          Initiatives Management
        </Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Manage physical and virtual workshops, community events, and programs.
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                {t.label} ({t.count})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={100} borderRadius={Radii.xl} />
          <Skeleton height={100} borderRadius={Radii.xl} />
        </View>
      ) : activeItems.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={24} color={colors.primary} />}
          title={`No ${tab.toLowerCase()} yet`}
          description="Published and draft initiatives will appear here."
        />
      ) : (
        activeItems.map((item) => {
          const rawDate = item.date || item.startDate;
          return (
            <Card key={item.id} style={styles.card}>
              <View style={styles.row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
                      {item.title}
                    </Text>
                    {item.status ? (
                      <Badge
                        label={item.status}
                        variant={item.status === "PUBLISHED" ? "success" : "outline"}
                      />
                    ) : null}
                  </View>
                  {item.location || rawDate ? (
                    <View style={styles.metaRow}>
                      {item.location ? (
                        <View style={styles.metaRow}>
                          <MapPin size={12} color={colors.mutedForeground} />
                          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                            {item.location}
                          </Text>
                        </View>
                      ) : null}
                      {rawDate ? (
                        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                          · {formatShortDate(rawDate).day} {formatShortDate(rawDate).month}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {item.description ? (
                    <Text
                      style={[styles.desc, { color: colors.mutedForeground }]}
                      numberOfLines={2}
                    >
                      {item.description}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => confirmDelete(item)}
                  style={[styles.deleteBtn, { backgroundColor: colors.destructiveSoft }]}
                >
                  <Trash2 size={15} color={colors.destructive} />
                </Pressable>
              </View>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

export default function OpsWorkshopsScreen() {
  return (
    <OperationsPinGuard>
      <WorkshopsBody />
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
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    padding: 13,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "800",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexWrap: "wrap",
  },
  meta: {
    fontSize: 11.5,
  },
  desc: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
