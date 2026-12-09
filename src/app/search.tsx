import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Calendar, GraduationCap, Paintbrush, Search, ShoppingBag, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Avatar, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";
import type {
  ArtistSummaryDTO,
  EventDTO,
  ProgramDTO,
  PublicProductDTO,
  WorkshopDTO,
} from "@/types/api";

interface SearchResponse {
  query: string;
  artists: ArtistSummaryDTO[];
  products: PublicProductDTO[];
  events: EventDTO[];
  programs: ProgramDTO[];
  workshops: WorkshopDTO[];
}

export default function SearchScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [rawQuery, setRawQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [rawQuery]);

  const query = useQuery({
    queryKey: ["search", debouncedQuery],
    queryFn: () =>
      apiFetch<SearchResponse>(
        `/api/v1/search?q=${encodeURIComponent(debouncedQuery)}`
      ),
    enabled: debouncedQuery.length >= 2,
  });

  const data = query.data;
  const totalResults =
    (data?.artists.length ?? 0) +
    (data?.products.length ?? 0) +
    (data?.events.length ?? 0) +
    (data?.programs.length ?? 0) +
    (data?.workshops.length ?? 0);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Input
        value={rawQuery}
        onChangeText={setRawQuery}
        placeholder="Search artists, shop items, events, workshops..."
        autoFocus
        leftSlot={<Search size={18} color={colors.mutedForeground} />}
        rightSlot={
          rawQuery.length > 0 ? (
            <Pressable onPress={() => setRawQuery("")}>
              <X size={16} color={colors.mutedForeground} />
            </Pressable>
          ) : null
        }
      />

      {debouncedQuery.length < 2 ? (
        <EmptyState
          icon={<Search size={22} color={colors.primary} />}
          title="Search Skrach Art"
          description="Type at least 2 characters to search across Artists, SkrachShop, Events, Programs, and Workshops."
        />
      ) : query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={62} borderRadius={Radii.md} />
          <Skeleton height={62} borderRadius={Radii.md} />
          <Skeleton height={62} borderRadius={Radii.md} />
        </View>
      ) : totalResults === 0 ? (
        <EmptyState
          icon={<Search size={22} color={colors.mutedForeground} />}
          title={`No matches for "${debouncedQuery}"`}
          description="Try a different artist name, artwork style, or event title."
        />
      ) : (
        <View style={{ gap: Spacing.lg }}>
          {data && data.artists.length > 0 ? (
            <Card style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.foreground }]}>Artists</Text>
              {data.artists.map((artist) => (
                <Pressable
                  key={artist.id}
                  onPress={() => router.push(`/artists/${artist.id}`)}
                  style={styles.row}
                >
                  <Avatar
                    uri={artist.profile?.avatarUrl || artist.image}
                    name={artist.name || "Artist"}
                    size={40}
                  />
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                      {artist.name || "Artist"}
                    </Text>
                    {artist.profile?.nickname ? (
                      <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                        @{artist.profile.nickname}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}

          {data && data.products.length > 0 ? (
            <Card style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.foreground }]}>SkrachShop</Text>
              {data.products.map((product) => (
                <Pressable
                  key={product.id}
                  onPress={() => router.push(`/shop/${product.slug}`)}
                  style={styles.row}
                >
                  <Image
                    source={{
                      uri: optimizeImageUrl(product.primaryImageUrl, { width: 120 }) ?? undefined,
                    }}
                    style={[styles.thumb, { backgroundColor: colors.muted }]}
                    contentFit="cover"
                  />
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                      {product.title}
                    </Text>
                    <Text style={[styles.price, { color: colors.primary }]}>
                      {formatMoney(product.minPriceCents, product.currency)}
                    </Text>
                  </View>
                  <ShoppingBag size={15} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </Card>
          ) : null}

          {data && data.events.length > 0 ? (
            <Card style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.foreground }]}>Events</Text>
              {data.events.map((event) => (
                <Pressable
                  key={event.id}
                  onPress={() => router.push(`/events/${event.id}`)}
                  style={styles.row}
                >
                  <View style={[styles.iconPill, { backgroundColor: colors.primarySoft }]}>
                    <Calendar size={16} color={colors.primary} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                      {event.title}
                    </Text>
                    <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                      {event.location} · {event.time}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}

          {data && data.programs.length > 0 ? (
            <Card style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.foreground }]}>Programs</Text>
              {data.programs.map((program) => (
                <Pressable
                  key={program.id}
                  onPress={() => router.push(`/programs/${program.id}`)}
                  style={styles.row}
                >
                  <View style={[styles.iconPill, { backgroundColor: colors.secondarySoft }]}>
                    <GraduationCap size={16} color={colors.secondary} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                      {program.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.rowSub, { color: colors.mutedForeground }]}
                    >
                      {program.description}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}

          {data && data.workshops.length > 0 ? (
            <Card style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.foreground }]}>Workshops</Text>
              {data.workshops.map((ws) => (
                <Pressable
                  key={ws.id}
                  onPress={() => router.push(`/workshops/${ws.id}`)}
                  style={styles.row}
                >
                  <View style={[styles.iconPill, { backgroundColor: colors.primarySoft }]}>
                    <Paintbrush size={16} color={colors.primary} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                      {ws.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.rowSub, { color: colors.mutedForeground }]}
                    >
                      {ws.instructorName || ws.location || "Workshop"}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  group: {
    gap: 12,
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  thumb: {
    width: 42,
    height: 42,
    borderRadius: Radii.sm,
  },
  iconPill: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  rowSub: {
    fontSize: 12,
  },
  price: {
    fontSize: 12.5,
    fontWeight: "700",
  },
});
