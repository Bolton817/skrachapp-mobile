import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Palette, Search, X } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";
import type { ArtistSummaryDTO } from "@/types/api";

/**
 * Compact single-row Artists Directory inside the Media Hub, mirroring
 * webapp's Artists tab (avatar, name, @moniker, right-aligned plain "Artist").
 */
export function ArtistsDirectoryView() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const baseQuery = useQuery({
    queryKey: ["media", "artists", ""],
    queryFn: () => apiFetch<{ data: ArtistSummaryDTO[] }>("/api/v1/media/artists"),
  });

  const searchQuery = useQuery({
    queryKey: ["media", "artists", debounced],
    queryFn: () =>
      apiFetch<{ data: ArtistSummaryDTO[] }>(
        `/api/v1/media/artists?query=${encodeURIComponent(debounced)}`
      ),
    enabled: debounced.length >= 2,
  });

  const artists = useMemo(() => {
    if (debounced.length >= 2 && searchQuery.data?.data) {
      return searchQuery.data.data;
    }
    const base = baseQuery.data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => {
      const name = (a.name || "").toLowerCase();
      const nick = (a.profile?.nickname || "").toLowerCase();
      return name.includes(q) || nick.includes(q);
    });
  }, [baseQuery.data, searchQuery.data, debounced, search]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 56 }]}>
      <View style={styles.searchWrap}>
        <Search size={16} color="rgba(255,255,255,0.6)" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search artists by name or @moniker..."
          placeholderTextColor="rgba(255,255,255,0.48)"
          style={styles.searchInput}
          autoCapitalize="none"
        />
        {search.length > 0 ? (
          <Pressable onPress={() => setSearch("")}>
            <X size={16} color="rgba(255,255,255,0.6)" />
          </Pressable>
        ) : null}
      </View>

      {baseQuery.isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={BrandColors.burntOrange} />
        </View>
      ) : artists.length === 0 ? (
        <View style={styles.centered}>
          <Palette size={26} color="rgba(255,255,255,0.5)" />
          <Text style={styles.emptyTitle}>No matching artists</Text>
        </View>
      ) : (
        <FlatList
          data={artists}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => {
            const avatar = optimizeImageUrl(item.profile?.avatarUrl || item.image, {
              width: 120,
            });
            const moniker = item.profile?.nickname
              ? `@${item.profile.nickname}`
              : item.name?.toLowerCase().replace(/\s+/g, "") || "artist";

            return (
              <Pressable
                onPress={() => router.push(`/artists/${item.id}`)}
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: "rgba(255,255,255,0.06)" },
                ]}
              >
                <Avatar uri={avatar} name={item.name || "Artist"} size={42} />
                <View style={styles.rowText}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name || "Artist"}
                  </Text>
                  <Text style={styles.moniker} numberOfLines={1}>
                    {moniker}
                  </Text>
                </View>
                <Text style={styles.roleLabel}>Artist</Text>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B0B0B",
    paddingHorizontal: Spacing.lg,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.09)",
    borderColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: 14,
    height: 42,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingBottom: 90,
  },
  emptyTitle: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 14,
    fontWeight: "600",
  },
  listContent: {
    paddingBottom: Spacing.bottomNavClearance + 16,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: Radii.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "700",
  },
  moniker: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 12.5,
  },
  roleLabel: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 12,
    fontWeight: "600",
  },
});
