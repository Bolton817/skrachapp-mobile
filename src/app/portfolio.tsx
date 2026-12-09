import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { FolderOpen, Heart, MessageCircle, Play, Plus } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton, type BadgeVariant } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

interface PortfolioItemDTO {
  id: string;
  title: string | null;
  type: "IMAGE" | "VIDEO" | string;
  status: string;
  mediaUrl: string;
  description: string;
  category: string | null;
  moderationMessage: string | null;
  likes: number;
  comments: number;
  createdAt: string;
}

interface PortfolioResponse {
  portfolio: PortfolioItemDTO[];
  counts: {
    total: number;
    live: number;
    pending: number;
    draft: number;
    rejected: number;
  };
}

function statusBadgeVariant(status: string): BadgeVariant {
  if (status === "LIVE") return "success";
  if (status === "PENDING") return "warning";
  if (status === "REJECTED") return "destructive";
  return "outline";
}

export default function PortfolioScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<"ALL" | "LIVE" | "PENDING" | "REJECTED">("ALL");

  const query = useQuery({
    queryKey: ["portfolio"],
    queryFn: () => apiFetch<PortfolioResponse>("/api/v1/studio/portfolio"),
  });

  const items = useMemo(() => {
    const list = query.data?.portfolio ?? [];
    if (filter === "ALL") return list;
    return list.filter((i) => i.status === filter);
  }, [query.data?.portfolio, filter]);

  const counts = query.data?.counts;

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
      <View style={styles.topRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {(
            [
              { key: "ALL", label: `All (${counts?.total ?? 0})` },
              { key: "LIVE", label: `Live (${counts?.live ?? 0})` },
              { key: "PENDING", label: `Pending (${counts?.pending ?? 0})` },
              { key: "REJECTED", label: `Rejected (${counts?.rejected ?? 0})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? "#FFFFFF" : colors.foreground },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Button
          title="Upload"
          size="sm"
          variant="primary"
          onPress={() => router.push("/upload")}
          leftIcon={<Plus size={14} color="#FFFFFF" />}
        />
      </View>

      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={150} borderRadius={Radii.lg} />
          <Skeleton height={150} borderRadius={Radii.lg} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={24} color={colors.primary} />}
          title="No portfolio works here"
          description="Upload your art photos or reels to build your Skrach Art portfolio."
          actionLabel="Upload Media"
          onAction={() => router.push("/upload")}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {items.map((art) => {
            const thumb =
              art.type === "VIDEO"
                ? getVideoPosterUrl(art.mediaUrl, 400)
                : optimizeImageUrl(art.mediaUrl, { width: 400 });
            return (
              <Card key={art.id} style={styles.card}>
                <View style={styles.cardRow}>
                  <View style={[styles.thumbWrap, { backgroundColor: colors.muted }]}>
                    <Image
                      source={{ uri: thumb ?? undefined }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                    {art.type === "VIDEO" ? (
                      <View style={styles.playPill}>
                        <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.cardInfo}>
                    <View style={styles.cardHeader}>
                      <Text
                        numberOfLines={1}
                        style={[styles.title, { color: colors.foreground }]}
                      >
                        {art.title || "Untitled Artwork"}
                      </Text>
                      <Badge label={art.status} variant={statusBadgeVariant(art.status)} />
                    </View>

                    <Text
                      numberOfLines={2}
                      style={[styles.desc, { color: colors.mutedForeground }]}
                    >
                      {art.description}
                    </Text>

                    <View style={styles.metrics}>
                      <View style={styles.metric}>
                        <Heart size={12} color={colors.primary} />
                        <Text style={[styles.metricText, { color: colors.mutedForeground }]}>
                          {art.likes}
                        </Text>
                      </View>
                      <View style={styles.metric}>
                        <MessageCircle size={12} color={colors.secondary} />
                        <Text style={[styles.metricText, { color: colors.mutedForeground }]}>
                          {art.comments}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {art.moderationMessage ? (
                  <View style={[styles.noteBox, { backgroundColor: colors.destructiveSoft }]}>
                    <Text style={[styles.noteText, { color: colors.destructive }]}>
                      Moderator Note: {art.moderationMessage}
                    </Text>
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 36,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pills: {
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    gap: 10,
  },
  cardRow: {
    flexDirection: "row",
    gap: 12,
  },
  thumbWrap: {
    width: 82,
    height: 98,
    borderRadius: Radii.md,
    overflow: "hidden",
    position: "relative",
  },
  playPill: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.58)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: {
    flex: 1,
    justifyContent: "space-between",
    gap: 4,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "700",
  },
  desc: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  metrics: {
    flexDirection: "row",
    gap: 14,
  },
  metric: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metricText: {
    fontSize: 12,
    fontWeight: "600",
  },
  noteBox: {
    padding: 10,
    borderRadius: Radii.md,
  },
  noteText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
