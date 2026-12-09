import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { GraduationCap } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";
import type { ProgramDTO } from "@/types/api";

export default function ProgramsDirectoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["programs"],
    queryFn: () => apiFetch<{ programs: ProgramDTO[] }>("/api/v1/programs"),
  });

  const programs = query.data?.programs ?? [];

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
          <Skeleton height={200} borderRadius={Radii.xl} />
          <Skeleton height={200} borderRadius={Radii.xl} />
        </View>
      ) : programs.length === 0 ? (
        <EmptyState
          icon={<GraduationCap size={22} color={colors.primary} />}
          title="No programs available"
          description="Creative fellowships and artist programs will be published here."
        />
      ) : (
        programs.map((program) => (
          <Pressable
            key={program.id}
            onPress={() => router.push(`/programs/${program.id}`)}
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Image
              source={{ uri: optimizeImageUrl(program.imageUrl, { width: 720 }) ?? undefined }}
              style={styles.image}
              contentFit="cover"
            />
            <View style={styles.body}>
              <View style={styles.row}>
                <Badge label={program.label || "Program"} variant="primary" />
                {program.duration ? <Badge label={program.duration} variant="outline" /> : null}
              </View>
              <Text style={[styles.title, { color: colors.foreground }]}>{program.title}</Text>
              <Text
                numberOfLines={2}
                style={[styles.desc, { color: colors.mutedForeground }]}
              >
                {program.description}
              </Text>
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
});
