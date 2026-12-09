import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import {
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Play,
  Share2,
  Sparkles,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";
import type { MediaItemDTO } from "@/types/api";

interface PublicArtistProfileDTO {
  id: string;
  name: string;
  image: string | null;
  role: string;
  profile: {
    bio: string | null;
    avatarUrl: string | null;
    coverPhoto: string | null;
    surname: string | null;
    nickname: string | null;
    interests: string[];
    hobbies: string | null;
    address?: string | null;
  } | null;
  artworks: MediaItemDTO[];
}

type ArtworkFilter = "ALL" | "VIDEO" | "IMAGE";

export default function PublicArtistProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<ArtworkFilter>("ALL");

  const query = useQuery({
    queryKey: ["artists", id],
    queryFn: () =>
      apiFetch<{ artist: PublicArtistProfileDTO }>(
        `/api/v1/artists/${encodeURIComponent(id || "")}`
      ),
    enabled: Boolean(id),
  });

  const artist = query.data?.artist;

  const filteredArtworks = useMemo(() => {
    const list = artist?.artworks ?? [];
    if (filter === "VIDEO") return list.filter((a) => a.type === "VIDEO");
    if (filter === "IMAGE") return list.filter((a) => a.type === "IMAGE");
    return list;
  }, [artist?.artworks, filter]);

  const handleShare = async () => {
    if (!artist) return;
    const handle = artist.profile?.nickname || artist.id;
    await Share.share({
      title: `${artist.name} on Skrach Art`,
      message: `Check out ${artist.name}'s portfolio on Skrach Art — ${APP_CONFIG.apiBaseUrl}/app/artists/${handle}`,
    });
  };

  if (query.isLoading) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <Skeleton height={156} borderRadius={0} />
        <View style={{ padding: Spacing.lg, gap: 12 }}>
          <Skeleton width={84} height={84} borderRadius={42} />
          <Skeleton width="60%" height={24} />
          <Skeleton height={90} borderRadius={Radii.lg} />
        </View>
      </ScrollView>
    );
  }

  if (!artist) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.lg }}>
        <EmptyState
          title="Artist not found"
          description="This artist profile may be private or no longer active."
        />
      </View>
    );
  }

  const avatarUrl = optimizeImageUrl(artist.profile?.avatarUrl || artist.image, { width: 240 });
  const coverUrl = optimizeImageUrl(artist.profile?.coverPhoto, { width: 960 });
  const moniker = artist.profile?.nickname || artist.name.toLowerCase().replace(/\s+/g, "");
  const allCount = artist.artworks.length;
  const videoCount = artist.artworks.filter((a) => a.type === "VIDEO").length;
  const imageCount = artist.artworks.filter((a) => a.type === "IMAGE").length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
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
      {/* Cover */}
      <View style={styles.coverWrap}>
        {coverUrl ? (
          <Image source={{ uri: coverUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <LinearGradient
            colors={[BrandColors.deepCharcoal, BrandColors.mutedTeal]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Avatar
            uri={avatarUrl}
            name={artist.name}
            size={84}
            ringColor={colors.background}
          />
          <Button
            title="Share Profile"
            variant="outline"
            size="sm"
            onPress={handleShare}
            leftIcon={<Share2 size={14} color={colors.foreground} />}
          />
        </View>

        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.foreground }]}>{artist.name}</Text>
            <Badge label={artist.role} variant="primary" />
          </View>
          <Text style={[styles.moniker, { color: colors.mutedForeground }]}>@{moniker}</Text>
          {artist.profile?.bio ? (
            <Text style={[styles.bio, { color: colors.foreground }]}>
              {artist.profile.bio}
            </Text>
          ) : null}
        </View>

        {artist.profile?.interests?.length ? (
          <View style={styles.chips}>
            {artist.profile.interests.map((interest) => (
              <Badge key={interest} label={interest} variant="secondary" />
            ))}
          </View>
        ) : null}

        {artist.profile?.hobbies ? (
          <Card>
            <View style={styles.hobbyHeader}>
              <Sparkles size={14} color={colors.primary} />
              <Text style={[styles.hobbyTitle, { color: colors.foreground }]}>
                Creative Practice & Hobbies
              </Text>
            </View>
            <Text style={[styles.hobbyText, { color: colors.mutedForeground }]}>
              {artist.profile.hobbies}
            </Text>
          </Card>
        ) : null}

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {(
            [
              { key: "ALL", label: `All (${allCount})`, icon: LayoutGrid },
              { key: "VIDEO", label: `Reels (${videoCount})`, icon: Film },
              { key: "IMAGE", label: `Photos (${imageCount})`, icon: ImageIcon },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            const Icon = tab.icon;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.primary : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Icon size={13} color={active ? "#FFFFFF" : colors.foreground} />
                <Text
                  style={[
                    styles.filterLabel,
                    { color: active ? "#FFFFFF" : colors.foreground },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Portfolio Grid (3:4 Aspect Ratio) */}
        {filteredArtworks.length === 0 ? (
          <EmptyState
            title="No artworks in this category"
            description="Uploaded reels and photos will appear in this portfolio once live."
          />
        ) : (
          <View style={styles.grid}>
            {filteredArtworks.map((art) => {
              const thumb =
                art.type === "VIDEO"
                  ? getVideoPosterUrl(art.mediaUrl, 400)
                  : optimizeImageUrl(art.mediaUrl, { width: 400 });
              return (
                <View
                  key={art.id}
                  style={[styles.tile, { backgroundColor: colors.muted }]}
                >
                  <Image
                    source={{ uri: thumb ?? undefined }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  {art.type === "VIDEO" ? (
                    <View style={styles.videoBadge}>
                      <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 40,
  },
  coverWrap: {
    height: 156,
    width: "100%",
  },
  body: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: -42,
  },
  identity: {
    gap: 4,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  name: {
    fontSize: 21,
    fontWeight: "800",
  },
  moniker: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  bio: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  hobbyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  hobbyTitle: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  hobbyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tile: {
    width: "31.5%",
    aspectRatio: 3 / 4,
    borderRadius: Radii.md,
    overflow: "hidden",
    position: "relative",
  },
  videoBadge: {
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
});
