import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  FolderOpen,
  Heart,
  Layers,
  Palette,
  ShoppingBag,
  Sparkles,
  Upload,
  Wallet,
} from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

interface StudioResponse {
  stats: {
    totalArtworks?: number;
    liveArtworks?: number;
    pendingArtworks?: number;
    totalLikes?: number;
    totalComments?: number;
    totalShares?: number;
  };
  recentProjects: Array<{
    id: string;
    title: string | null;
    type: string;
    status: string;
    mediaUrl: string;
    likes: number;
  }>;
  productSummary: {
    total: number;
    drafts: number;
    pending: number;
    published: number;
    rejected: number;
    totalStock: number;
  } | null;
}

export default function StudioTabScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { role } = useAppSession();

  const isCreator = role === "STUDENT" || role === "ARTIST" || role === "ADMIN";
  const isArtist = role === "ARTIST";

  const studioQuery = useQuery({
    queryKey: ["studio", "dashboard"],
    queryFn: () => apiFetch<StudioResponse>("/api/v1/studio"),
    enabled: isCreator,
  });

  if (!isCreator) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Card style={styles.ctaCard}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
            <Sparkles size={28} color={colors.primary} />
          </View>
          <Text style={[styles.ctaTitle, { color: colors.foreground }]}>
            Become a Skrach Art Creator
          </Text>
          <Text style={[styles.ctaDesc, { color: colors.mutedForeground }]}>
            Apply to unlock Creator Studio, publish reels & artworks to the feed, sell
            products on SkrachShop, and withdraw your earnings via M-Pesa.
          </Text>
          <Button
            title="Apply to Become an Artist"
            variant="primary"
            size="lg"
            fullWidth
            onPress={() => router.push("/apply/artist")}
          />
        </Card>
      </ScrollView>
    );
  }

  const data = studioQuery.data;
  const stats = data?.stats;
  const prod = data?.productSummary;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={studioQuery.isRefetching}
          onRefresh={() => {
            void studioQuery.refetch();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.heading, { color: colors.foreground }]}>Creator Studio</Text>
          <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
            Publish artworks, manage listings, and track earnings
          </Text>
        </View>
        <Badge label={role} variant="primary" />
      </View>

      {/* Quick Action Grid */}
      <View style={styles.actionGrid}>
        <Pressable
          onPress={() => router.push("/upload")}
          style={[
            styles.actionCard,
            { backgroundColor: colors.primary, borderColor: colors.primary },
          ]}
        >
          <Upload size={22} color="#FFFFFF" />
          <Text style={[styles.actionLabel, { color: "#FFFFFF" }]}>Upload Media</Text>
          <Text style={[styles.actionHint, { color: "rgba(255,255,255,0.82)" }]}>
            Photo or Reel to R2
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/portfolio")}
          style={[
            styles.actionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <FolderOpen size={22} color={colors.primary} />
          <Text style={[styles.actionLabel, { color: colors.foreground }]}>My Portfolio</Text>
          <Text style={[styles.actionHint, { color: colors.mutedForeground }]}>
            Live & pending status
          </Text>
        </Pressable>

        {isArtist ? (
          <>
            <Pressable
              onPress={() => router.push("/studio/products")}
              style={[
                styles.actionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <ShoppingBag size={22} color={colors.secondary} />
              <Text style={[styles.actionLabel, { color: colors.foreground }]}>
                My Products
              </Text>
              <Text style={[styles.actionHint, { color: colors.mutedForeground }]}>
                {prod ? `${prod.published} live · ${prod.totalStock} stock` : "SkrachShop"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/wallet")}
              style={[
                styles.actionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Wallet size={22} color={colors.mpesa} />
              <Text style={[styles.actionLabel, { color: colors.foreground }]}>
                Artist Wallet
              </Text>
              <Text style={[styles.actionHint, { color: colors.mutedForeground }]}>
                Earnings & M-Pesa
              </Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={() => router.push("/apply/artist")}
            style={[
              styles.actionCard,
              { backgroundColor: colors.card, borderColor: colors.border, width: "100%" },
            ]}
          >
            <Palette size={22} color={colors.secondary} />
            <Text style={[styles.actionLabel, { color: colors.foreground }]}>
              Upgrade to Artist Seller
            </Text>
            <Text style={[styles.actionHint, { color: colors.mutedForeground }]}>
              Apply to sell products in SkrachShop and unlock Artist Wallet
            </Text>
          </Pressable>
        )}
      </View>

      {/* KPI Metrics */}
      {studioQuery.isLoading ? (
        <Skeleton height={92} borderRadius={Radii.lg} />
      ) : (
        <View style={styles.kpiRow}>
          <Card style={styles.kpiCard}>
            <Layers size={16} color={colors.primary} />
            <Text style={[styles.kpiValue, { color: colors.foreground }]}>
              {stats?.liveArtworks ?? stats?.totalArtworks ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Live Works</Text>
          </Card>
          <Card style={styles.kpiCard}>
            <Heart size={16} color={colors.primary} />
            <Text style={[styles.kpiValue, { color: colors.foreground }]}>
              {stats?.totalLikes ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Total Likes</Text>
          </Card>
          <Card style={styles.kpiCard}>
            <ShoppingBag size={16} color={colors.secondary} />
            <Text style={[styles.kpiValue, { color: colors.foreground }]}>
              {prod?.published ?? 0}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Shop Live</Text>
          </Card>
        </View>
      )}

      {/* Recent Projects */}
      <View style={{ gap: 10 }}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Recent Uploads
        </Text>
        {data?.recentProjects?.length ? (
          <View style={{ gap: 10 }}>
            {data.recentProjects.slice(0, 5).map((item) => {
              const thumb =
                item.type === "VIDEO"
                  ? getVideoPosterUrl(item.mediaUrl, 240)
                  : optimizeImageUrl(item.mediaUrl, { width: 240 });
              return (
                <Pressable
                  key={item.id}
                  onPress={() => router.push("/portfolio")}
                  style={[
                    styles.projectRow,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Image
                    source={{ uri: thumb ?? undefined }}
                    style={[styles.projectThumb, { backgroundColor: colors.muted }]}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.projectTitle, { color: colors.foreground }]}
                    >
                      {item.title || "Untitled Artwork"}
                    </Text>
                    <Text style={[styles.projectSub, { color: colors.mutedForeground }]}>
                      {item.type} · {item.likes ?? 0} likes
                    </Text>
                  </View>
                  <Badge
                    label={item.status}
                    variant={
                      item.status === "LIVE"
                        ? "success"
                        : item.status === "REJECTED"
                          ? "destructive"
                          : "warning"
                    }
                  />
                </Pressable>
              );
            })}
          </View>
        ) : (
          <EmptyState
            title="No uploads yet"
            description="Tap Upload Media above to share your first artwork or reel."
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
    gap: Spacing.lg,
  },
  ctaCard: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 28,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaTitle: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  ctaDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: {
    fontSize: 21,
    fontWeight: "800",
  },
  subheading: {
    fontSize: 12.5,
  },
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  actionCard: {
    width: "48%",
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  actionLabel: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  actionHint: {
    fontSize: 11.5,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    padding: 12,
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: "800",
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  projectRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  projectThumb: {
    width: 52,
    height: 52,
    borderRadius: Radii.md,
  },
  projectTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  projectSub: {
    fontSize: 12,
  },
});
