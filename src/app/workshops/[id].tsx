import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Calendar, Clock, MapPin, Share2, UserCheck, Users } from "lucide-react-native";
import React from "react";
import { ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { formatShortDate, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";
import type { WorkshopDTO } from "@/types/api";

export default function WorkshopDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["workshops", id],
    queryFn: () => apiFetch<{ workshop: WorkshopDTO }>(`/api/v1/workshops/${id}`),
    enabled: Boolean(id),
  });

  const ws = query.data?.workshop;

  const handleShare = async () => {
    if (!ws) return;
    await Share.share({
      title: ws.title,
      message: `Join workshop "${ws.title}" on Skrach Art — ${APP_CONFIG.apiBaseUrl}/app/workshops/${ws.id}`,
    });
  };

  if (query.isLoading) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Skeleton height={220} borderRadius={Radii.xl} />
        <Skeleton height={28} width="75%" />
        <Skeleton height={130} borderRadius={Radii.lg} />
      </ScrollView>
    );
  }

  if (!ws) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          title="Workshop not found"
          description="This workshop may have ended or been removed."
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Image
        source={{ uri: optimizeImageUrl(ws.imageUrl, { width: 960 }) ?? undefined }}
        style={styles.hero}
        contentFit="cover"
      />

      <View style={styles.badges}>
        <Badge
          label={ws.price && ws.price > 0 ? `Ksh ${ws.price.toLocaleString()}` : "Free Workshop"}
          variant="secondary"
        />
        {ws.capacity ? <Badge label={`${ws.capacity} spots`} variant="outline" /> : null}
      </View>

      <Text style={[styles.title, { color: colors.foreground }]}>{ws.title}</Text>

      <Card style={styles.metaCard}>
        {ws.date ? (
          <View style={styles.metaRow}>
            <Calendar size={16} color={colors.primary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              {formatShortDate(ws.date).full}
            </Text>
          </View>
        ) : null}
        {ws.time ? (
          <View style={styles.metaRow}>
            <Clock size={16} color={colors.primary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>{ws.time}</Text>
          </View>
        ) : null}
        {ws.location ? (
          <View style={styles.metaRow}>
            <MapPin size={16} color={colors.primary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>{ws.location}</Text>
          </View>
        ) : null}
        {ws.instructorName ? (
          <View style={styles.metaRow}>
            <UserCheck size={16} color={colors.secondary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              Instructor: {ws.instructorName}
            </Text>
          </View>
        ) : null}
        {ws.capacity ? (
          <View style={styles.metaRow}>
            <Users size={16} color={colors.secondary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              Limited to {ws.capacity} participants
            </Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
          Workshop Details
        </Text>
        <Text style={[styles.bodyText, { color: colors.mutedForeground }]}>
          {ws.description}
        </Text>
      </Card>

      {ws.skillsGained ? (
        <Card>
          <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
            What You&apos;ll Learn
          </Text>
          <Text style={[styles.bodyText, { color: colors.mutedForeground }]}>
            {ws.skillsGained}
          </Text>
        </Card>
      ) : null}

      {ws.prerequisites ? (
        <Card>
          <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
            Prerequisites
          </Text>
          <Text style={[styles.bodyText, { color: colors.mutedForeground }]}>
            {ws.prerequisites}
          </Text>
        </Card>
      ) : null}

      <Button
        title="Share Workshop"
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
