import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Paintbrush, Users } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";
import type { WorkshopDTO } from "@/types/api";

export default function WorkshopsDirectoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["workshops"],
    queryFn: () => apiFetch<{ workshops: WorkshopDTO[] }>("/api/v1/workshops"),
  });

  const workshops = query.data?.workshops ?? [];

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
          <Skeleton height={180} borderRadius={Radii.xl} />
          <Skeleton height={180} borderRadius={Radii.xl} />
        </View>
      ) : workshops.length === 0 ? (
        <EmptyState
          icon={<Paintbrush size={22} color={colors.primary} />}
          title="No workshops scheduled"
          description="Hands-on art workshops and studio masterclasses will appear here."
        />
      ) : (
        workshops.map((ws) => (
          <Pressable
            key={ws.id}
            onPress={() => router.push(`/workshops/${ws.id}`)}
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Image
              source={{ uri: optimizeImageUrl(ws.imageUrl, { width: 720 }) ?? undefined }}
              style={styles.image}
              contentFit="cover"
            />
            <View style={styles.body}>
              <View style={styles.row}>
                <Badge
                  label={ws.price && ws.price > 0 ? `Ksh ${ws.price.toLocaleString()}` : "Free"}
                  variant="secondary"
                />
                {ws.instructorName ? (
                  <Badge label={`By ${ws.instructorName}`} variant="outline" />
                ) : null}
              </View>
              <Text style={[styles.title, { color: colors.foreground }]}>{ws.title}</Text>
              <Text
                numberOfLines={2}
                style={[styles.desc, { color: colors.mutedForeground }]}
              >
                {ws.description}
              </Text>
              {ws.capacity ? (
                <View style={styles.metaRow}>
                  <Users size={13} color={colors.primary} />
                  <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                    {ws.capacity} spots available
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        ))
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
  image: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#1F1F1F",
  },
  body: {
    padding: Spacing.lg,
    gap: 6,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
  },
  desc: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  metaText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
});
