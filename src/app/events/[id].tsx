import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Calendar, Clock, MapPin, Share2, Users } from "lucide-react-native";
import React from "react";
import { ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { formatShortDate, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";
import type { EventDTO } from "@/types/api";

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["events", id],
    queryFn: () => apiFetch<{ event: EventDTO }>(`/api/v1/events/${id}`),
    enabled: Boolean(id),
  });

  const event = query.data?.event;

  const handleShare = async () => {
    if (!event) return;
    await Share.share({
      title: event.title,
      message: `${event.title} at ${event.location} — ${APP_CONFIG.apiBaseUrl}/app/events/${event.id}`,
    });
  };

  if (query.isLoading) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Skeleton height={220} borderRadius={Radii.xl} />
        <Skeleton height={28} width="70%" />
        <Skeleton height={120} borderRadius={Radii.lg} />
      </ScrollView>
    );
  }

  if (!event) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          title="Event not found"
          description="This event may have been removed or is no longer published."
        />
      </View>
    );
  }

  const date = formatShortDate(event.date);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Image
        source={{ uri: optimizeImageUrl(event.imageUrl, { width: 960 }) ?? undefined }}
        style={styles.hero}
        contentFit="cover"
      />

      <View style={styles.badges}>
        <Badge
          label={event.price && event.price > 0 ? `Ksh ${event.price.toLocaleString()}` : "Free Entry"}
          variant={event.price && event.price > 0 ? "primary" : "success"}
        />
        {event.organizer ? <Badge label={event.organizer} variant="outline" /> : null}
      </View>

      <Text style={[styles.title, { color: colors.foreground }]}>{event.title}</Text>

      <Card style={styles.metaCard}>
        <View style={styles.metaRow}>
          <Calendar size={16} color={colors.primary} />
          <Text style={[styles.metaText, { color: colors.foreground }]}>{date.full}</Text>
        </View>
        <View style={styles.metaRow}>
          <Clock size={16} color={colors.primary} />
          <Text style={[styles.metaText, { color: colors.foreground }]}>{event.time}</Text>
        </View>
        <View style={styles.metaRow}>
          <MapPin size={16} color={colors.primary} />
          <Text style={[styles.metaText, { color: colors.foreground }]}>{event.location}</Text>
        </View>
        {event.capacity ? (
          <View style={styles.metaRow}>
            <Users size={16} color={colors.secondary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              Capacity: {event.capacity} guests
            </Text>
          </View>
        ) : null}
      </Card>

      {event.description ? (
        <Card>
          <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
            About this Event
          </Text>
          <Text style={[styles.bodyText, { color: colors.mutedForeground }]}>
            {event.description}
          </Text>
        </Card>
      ) : null}

      <Button
        title="Share Event"
        variant="primary"
        size="lg"
        fullWidth
        onPress={handleShare}
        leftIcon={<Share2 size={16} color="#FFFFFF" />}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  hero: {
    width: "100%",
    aspectRatio: 16 / 10,
    borderRadius: Radii.xl,
    backgroundColor: "#1F1F1F",
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  metaCard: {
    gap: 10,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  metaText: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
  },
});
