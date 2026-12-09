import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Calendar, Clock, MapPin } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { formatShortDate, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";
import type { EventDTO } from "@/types/api";

export default function EventsDirectoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["events"],
    queryFn: () => apiFetch<{ events: EventDTO[] }>("/api/v1/events"),
  });

  const events = query.data?.events ?? [];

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
      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={210} borderRadius={Radii.xl} />
          <Skeleton height={210} borderRadius={Radii.xl} />
        </View>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} color={colors.primary} />}
          title="No upcoming events"
          description="Check back soon for new exhibitions, gallery openings, and community gatherings."
        />
      ) : (
        events.map((event) => {
          const date = formatShortDate(event.date);
          return (
            <Pressable
              key={event.id}
              onPress={() => router.push(`/events/${event.id}`)}
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.imageWrap}>
                <Image
                  source={{ uri: optimizeImageUrl(event.imageUrl, { width: 720 }) ?? undefined }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <View
                  style={[
                    styles.dateBadge,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.dateText, { color: colors.foreground }]}>
                    {date.day} {date.month}
                  </Text>
                </View>
              </View>
              <View style={styles.body}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
                    {event.title}
                  </Text>
                  <Badge
                    label={event.price && event.price > 0 ? `Ksh ${event.price.toLocaleString()}` : "Free"}
                    variant={event.price && event.price > 0 ? "primary" : "success"}
                  />
                </View>
                <View style={styles.metaRow}>
                  <Clock size={13} color={colors.primary} />
                  <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                    {date.full} · {event.time}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <MapPin size={13} color={colors.primary} />
                  <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                    {event.location}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })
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
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#1F1F1F",
  },
  dateBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  dateText: {
    fontSize: 11,
    fontWeight: "800",
  },
  body: {
    padding: Spacing.lg,
    gap: 6,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    flex: 1,
  },
});
