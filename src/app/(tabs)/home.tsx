import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  ArrowRight,
  Calendar,
  MapPin,
  Play,
  ShoppingBag,
  Users,
  WifiOff,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { formatShortDate, getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";
import type { HomeFeedResponse } from "@/types/api";

function SectionHeader({
  title,
  onSeeAll,
}: {
  title: string;
  onSeeAll?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} style={styles.seeAllBtn}>
          <Text style={[styles.seeAllText, { color: colors.primary }]}>See all</Text>
          <ArrowRight size={13} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export default function HomeTabScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { user } = useAppSession();
  const [heroIndex, setHeroIndex] = useState(0);

  const homeQuery = useQuery({
    queryKey: ["home"],
    queryFn: () => apiFetch<HomeFeedResponse>("/api/v1/home"),
  });

  const programs = homeQuery.data?.programs ?? [];
  const events = homeQuery.data?.events ?? [];
  const workshops = homeQuery.data?.workshops ?? [];
  const artists = homeQuery.data?.artists ?? [];
  const reels = (homeQuery.data?.reels ?? []).slice(0, 7);
  const featuredProducts = (homeQuery.data?.featuredProducts ?? []).slice(0, 7);

  useEffect(() => {
    if (programs.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % programs.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [programs.length]);

  const activeProgram = programs[heroIndex % Math.max(1, programs.length)];

  if (homeQuery.isLoading) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Skeleton width="55%" height={16} />
        <Skeleton width="75%" height={24} />
        <Skeleton height={190} borderRadius={Radii.xl} />
        <View style={styles.skeletonRow}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width={54} height={54} borderRadius={27} />
          ))}
        </View>
        <Skeleton height={150} borderRadius={Radii.lg} />
      </ScrollView>
    );
  }

  if (homeQuery.isError) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <EmptyState
          icon={<WifiOff size={22} color={colors.primary} />}
          title="Could not load Home feed"
          description="Check your internet connection and pull or tap retry to sync with Skrach Art."
          actionLabel="Try Again"
          onAction={() => homeQuery.refetch()}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={homeQuery.isRefetching}
          onRefresh={() => {
            void homeQuery.refetch();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Compact Greeting Header */}
      <View style={styles.greeting}>
        <Text style={[styles.greetingSub, { color: colors.mutedForeground }]}>
          Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""},
        </Text>
        <Text style={[styles.greetingTitle, { color: colors.foreground }]}>
          Explore, Learn, Be Inspired
        </Text>
      </View>

      {/* 2. Featured Program Hero Carousel */}
      {activeProgram ? (
        <Pressable
          onPress={() => router.push(`/programs/${activeProgram.id}`)}
          style={styles.heroCard}
        >
          <Image
            source={{ uri: optimizeImageUrl(activeProgram.imageUrl, { width: 900 }) ?? undefined }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={250}
          />
          <LinearGradient
            colors={["rgba(0,0,0,0.08)", "rgba(0,0,0,0.52)", "rgba(0,0,0,0.88)"]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroOverlay}>
            <Badge label={activeProgram.label || "Program"} variant="primary" />
            <Text style={styles.heroTitle} numberOfLines={1}>
              {activeProgram.title}
            </Text>
            <Text style={styles.heroDesc} numberOfLines={1}>
              {activeProgram.description}
            </Text>
            <View style={styles.heroButtons}>
              <Button
                title="Join Now"
                size="sm"
                variant="primary"
                onPress={() => router.push(`/programs/${activeProgram.id}`)}
              />
              <Button
                title="Learn More"
                size="sm"
                variant="outline"
                onPress={() => router.push(`/programs/${activeProgram.id}`)}
                style={styles.heroGhostBtn}
                textStyle={{ color: "#FFFFFF" }}
              />
            </View>
          </View>

          {programs.length > 1 ? (
            <View style={styles.dots}>
              {programs.map((p, idx) => (
                <Pressable
                  key={p.id}
                  onPress={() => setHeroIndex(idx)}
                  style={[
                    styles.dot,
                    {
                      width: idx === heroIndex ? 18 : 6,
                      backgroundColor:
                        idx === heroIndex
                          ? BrandColors.burntOrange
                          : "rgba(255,255,255,0.5)",
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </Pressable>
      ) : null}

      {/* 3. Featured Artists Strip */}
      <View style={styles.section}>
        <SectionHeader
          title="Featured Artists"
          onSeeAll={() => router.navigate("/(tabs)/media")}
        />
        {artists.length === 0 ? (
          <Card>
            <Text style={[styles.emptyInline, { color: colors.mutedForeground }]}>
              Featured artists will appear here soon.
            </Text>
          </Card>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.artistStrip}
          >
            {artists.slice(0, 10).map((artist) => {
              const avatarUri = optimizeImageUrl(
                artist.profile?.avatarUrl || artist.image,
                { width: 160 }
              );
              const handle = artist.profile?.nickname
                ? `@${artist.profile.nickname}`
                : artist.name?.split(" ")[0] || "Artist";

              return (
                <Pressable
                  key={artist.id}
                  onPress={() => router.push(`/artists/${artist.id}`)}
                  style={styles.artistItem}
                >
                  <Avatar
                    uri={avatarUri}
                    name={artist.name || handle}
                    size={54}
                    ringColor={colors.primaryBorder}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.artistLabel, { color: colors.foreground }]}
                  >
                    {handle}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* 4. Upcoming Events */}
      <View style={styles.section}>
        <SectionHeader title="Events" onSeeAll={() => router.push("/events")} />
        {events.length === 0 ? (
          <Card>
            <Text style={[styles.emptyInline, { color: colors.mutedForeground }]}>
              No upcoming events scheduled right now.
            </Text>
          </Card>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalList}
          >
            {events.map((event) => {
              const dateMeta = formatShortDate(event.date);
              return (
                <Pressable
                  key={event.id}
                  onPress={() => router.push(`/events/${event.id}`)}
                  style={[
                    styles.eventCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.eventImgWrap}>
                    <Image
                      source={{ uri: optimizeImageUrl(event.imageUrl, { width: 420 }) ?? undefined }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                    <View
                      style={[
                        styles.datePill,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.datePillText, { color: colors.foreground }]}>
                        {dateMeta.day} {dateMeta.month}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.eventBody}>
                    <Text
                      numberOfLines={1}
                      style={[styles.cardTitle, { color: colors.foreground }]}
                    >
                      {event.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <MapPin size={11} color={colors.primary} />
                      <Text
                        numberOfLines={1}
                        style={[styles.cardSub, { color: colors.mutedForeground }]}
                      >
                        {event.location}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* 5. Visit SkrachShop Banner */}
      <Pressable onPress={() => router.navigate("/(tabs)/shop")}>
        <LinearGradient
          colors={["#1E1B4B", "#312E81", BrandColors.burntOrange]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.shopBanner}
        >
          <View style={styles.shopBannerLeft}>
            <View style={styles.shopIconBox}>
              <ShoppingBag size={18} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.shopBannerTitle}>Visit SkrachShop</Text>
              <Text style={styles.shopBannerSub} numberOfLines={1}>
                Curated prints, originals & collectibles
              </Text>
            </View>
          </View>
          <View style={styles.shopBannerCta}>
            <Text style={styles.shopBannerCtaText}>Shop</Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </View>
        </LinearGradient>
      </Pressable>

      {/* 6. Featured Reels */}
      <View style={styles.section}>
        <SectionHeader
          title="Featured Reels"
          onSeeAll={() => router.navigate("/(tabs)/media")}
        />
        {reels.length === 0 ? (
          <Card>
            <Text style={[styles.emptyInline, { color: colors.mutedForeground }]}>
              No featured reels available yet.
            </Text>
          </Card>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalList}
          >
            {reels.map((reel) => {
              const poster =
                reel.type === "VIDEO"
                  ? getVideoPosterUrl(reel.mediaUrl, 360)
                  : optimizeImageUrl(reel.mediaUrl, { width: 360 });
              const authorHandle =
                reel.author?.profile?.nickname || reel.author?.name || "Artist";
              return (
                <Pressable
                  key={reel.id}
                  onPress={() => router.navigate("/(tabs)/media")}
                  style={styles.reelCard}
                >
                  <Image
                    source={{ uri: poster ?? undefined }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  <LinearGradient
                    colors={["transparent", "rgba(0,0,0,0.78)"]}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.reelPlayBadge}>
                    <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
                  </View>
                  <View style={styles.reelFooter}>
                    <Avatar
                      uri={reel.author?.profile?.avatarUrl || reel.author?.image}
                      name={authorHandle}
                      size={20}
                    />
                    <Text numberOfLines={1} style={styles.reelAuthor}>
                      {authorHandle}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* 7. Featured SkrachShop Products */}
      {featuredProducts.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader
            title="SkrachShop Picks"
            onSeeAll={() => router.navigate("/(tabs)/shop")}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalList}
          >
            {featuredProducts.map((product) => (
              <Pressable
                key={product.id}
                onPress={() => router.push(`/shop/${product.slug}`)}
                style={[
                  styles.productCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.productImgWrap, { backgroundColor: colors.muted }]}>
                  <Image
                    source={{
                      uri: optimizeImageUrl(product.primaryImageUrl, { width: 400 }) ?? undefined,
                    }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                </View>
                <View style={styles.productBody}>
                  <Text
                    numberOfLines={1}
                    style={[styles.cardTitle, { color: colors.foreground }]}
                  >
                    {product.title}
                  </Text>
                  <Text style={[styles.priceText, { color: colors.primary }]}>
                    {formatMoney(product.minPriceCents, product.currency)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* 8. Live Workshops */}
      <View style={styles.section}>
        <SectionHeader title="Workshops" onSeeAll={() => router.push("/workshops")} />
        {workshops.length === 0 ? (
          <Card>
            <Text style={[styles.emptyInline, { color: colors.mutedForeground }]}>
              No workshops scheduled right now.
            </Text>
          </Card>
        ) : (
          <View style={styles.workshopList}>
            {workshops.slice(0, 3).map((ws) => (
              <Pressable
                key={ws.id}
                onPress={() => router.push(`/workshops/${ws.id}`)}
                style={[
                  styles.workshopRow,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Image
                  source={{ uri: optimizeImageUrl(ws.imageUrl, { width: 280 }) ?? undefined }}
                  style={styles.workshopThumb}
                  contentFit="cover"
                />
                <View style={styles.workshopInfo}>
                  <Text
                    numberOfLines={1}
                    style={[styles.cardTitle, { color: colors.foreground }]}
                  >
                    {ws.title}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={[styles.cardSub, { color: colors.mutedForeground }]}
                  >
                    {ws.description}
                  </Text>
                  <View style={styles.workshopMeta}>
                    <Badge
                      label={ws.price && ws.price > 0 ? `Ksh ${ws.price.toLocaleString()}` : "Free"}
                      variant="secondary"
                    />
                    {ws.capacity ? (
                      <View style={styles.metaRow}>
                        <Users size={11} color={colors.mutedForeground} />
                        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                          {ws.capacity} spots
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* 9. Creative Programs Directory Shortcut */}
      {programs.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Programs" onSeeAll={() => router.push("/programs")} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalList}
          >
            {programs.slice(0, 5).map((program) => (
              <Pressable
                key={program.id}
                onPress={() => router.push(`/programs/${program.id}`)}
                style={[
                  styles.programCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Image
                  source={{ uri: optimizeImageUrl(program.imageUrl, { width: 440 }) ?? undefined }}
                  style={styles.programImg}
                  contentFit="cover"
                />
                <View style={styles.eventBody}>
                  <Badge label={program.label || "Program"} variant="outline" />
                  <Text
                    numberOfLines={1}
                    style={[styles.cardTitle, { color: colors.foreground, marginTop: 4 }]}
                  >
                    {program.title}
                  </Text>
                  <View style={styles.metaRow}>
                    <Calendar size={11} color={colors.primary} />
                    <Text
                      numberOfLines={1}
                      style={[styles.cardSub, { color: colors.mutedForeground }]}
                    >
                      {program.duration || "Open Enrollment"}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
    gap: Spacing.xl,
  },
  skeletonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  greeting: {
    gap: 2,
  },
  greetingSub: {
    fontSize: 13,
    fontWeight: "500",
  },
  greetingTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroCard: {
    height: 196,
    borderRadius: Radii.xl,
    overflow: "hidden",
    backgroundColor: "#141414",
    justifyContent: "flex-end",
  },
  heroOverlay: {
    padding: Spacing.lg,
    gap: 5,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "800",
  },
  heroDesc: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 12.5,
  },
  heroButtons: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
  heroGhostBtn: {
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  dots: {
    position: "absolute",
    bottom: 14,
    right: 14,
    flexDirection: "row",
    gap: 5,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  seeAllText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  emptyInline: {
    fontSize: 13,
    textAlign: "center",
  },
  artistStrip: {
    gap: 14,
    paddingRight: 8,
  },
  artistItem: {
    width: 66,
    alignItems: "center",
    gap: 6,
  },
  artistLabel: {
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
  horizontalList: {
    gap: 10,
    paddingRight: 8,
  },
  eventCard: {
    width: 152,
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  eventImgWrap: {
    width: "100%",
    aspectRatio: 4 / 3,
    backgroundColor: "#1F1F1F",
  },
  datePill: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  datePillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  eventBody: {
    padding: 10,
    gap: 4,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  cardSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  shopBanner: {
    borderRadius: Radii.xl,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  shopBannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  shopIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  shopBannerTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  shopBannerSub: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 11.5,
  },
  shopBannerCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.20)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.md,
  },
  shopBannerCtaText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700",
  },
  reelCard: {
    width: 116,
    aspectRatio: 9 / 15,
    borderRadius: Radii.lg,
    overflow: "hidden",
    backgroundColor: "#141414",
    justifyContent: "space-between",
    padding: 8,
  },
  reelPlayBadge: {
    alignSelf: "flex-end",
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center",
    justifyContent: "center",
  },
  reelFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  reelAuthor: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    flex: 1,
  },
  productCard: {
    width: 146,
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  productImgWrap: {
    width: "100%",
    aspectRatio: 1,
  },
  productBody: {
    padding: 10,
    gap: 3,
  },
  priceText: {
    fontSize: 13,
    fontWeight: "800",
  },
  workshopList: {
    gap: 10,
  },
  workshopRow: {
    flexDirection: "row",
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  workshopThumb: {
    width: 104,
    height: 104,
    backgroundColor: "#1F1F1F",
  },
  workshopInfo: {
    flex: 1,
    padding: 10,
    justifyContent: "space-between",
    gap: 4,
  },
  workshopMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  programCard: {
    width: 204,
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  programImg: {
    width: "100%",
    height: 106,
    backgroundColor: "#1F1F1F",
  },
});
