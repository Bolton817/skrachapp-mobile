import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Calendar, Clock, Share2, Sparkles, Users } from "lucide-react-native";
import React from "react";
import { ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { formatShortDate, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";
import type { ProgramDTO } from "@/types/api";

export default function ProgramDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["programs", id],
    queryFn: () => apiFetch<{ program: ProgramDTO }>(`/api/v1/programs/${id}`),
    enabled: Boolean(id),
  });

  const program = query.data?.program;

  const handleShare = async () => {
    if (!program) return;
    await Share.share({
      title: program.title,
      message: `Explore ${program.title} on Skrach Art — ${APP_CONFIG.apiBaseUrl}/app/programs/${program.id}`,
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

  if (!program) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          title="Program not found"
          description="This program is unavailable or no longer published."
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
        source={{ uri: optimizeImageUrl(program.imageUrl, { width: 960 }) ?? undefined }}
        style={styles.hero}
        contentFit="cover"
      />

      <View style={styles.badges}>
        <Badge label={program.label || "Program"} variant="primary" />
        <Badge
          label={program.price && program.price > 0 ? `Ksh ${program.price.toLocaleString()}` : "Free"}
          variant="success"
        />
      </View>

      <Text style={[styles.title, { color: colors.foreground }]}>{program.title}</Text>

      <Card style={styles.metaCard}>
        {program.startDate ? (
          <View style={styles.metaRow}>
            <Calendar size={16} color={colors.primary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              Starts {formatShortDate(program.startDate).full}
            </Text>
          </View>
        ) : null}
        {program.duration ? (
          <View style={styles.metaRow}>
            <Clock size={16} color={colors.primary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              Duration: {program.duration}
            </Text>
          </View>
        ) : null}
        {program.capacity ? (
          <View style={styles.metaRow}>
            <Users size={16} color={colors.secondary} />
            <Text style={[styles.metaText, { color: colors.foreground }]}>
              {program.capacity} cohort spots
            </Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={[styles.sectionHeading, { color: colors.foreground }]}>Overview</Text>
        <Text style={[styles.bodyText, { color: colors.mutedForeground }]}>
          {program.description}
        </Text>
      </Card>

      {program.benefits ? (
        <Card>
          <View style={styles.headingIconRow}>
            <Sparkles size={16} color={colors.primary} />
            <Text style={[styles.sectionHeading, { color: colors.foreground, marginBottom: 0 }]}>
              Program Benefits
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: colors.mutedForeground, marginTop: 8 }]}>
            {program.benefits}
          </Text>
        </Card>
      ) : null}

      <Button
        title="Share Program"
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
  },
  headingIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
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
