import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Plus, Search, Sparkles, Trash2 } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Badge, Button, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

interface TempArtistDTO {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  profile?: {
    nickname?: string | null;
    bio?: string | null;
    avatarUrl?: string | null;
  } | null;
  _count?: {
    artworks?: number;
  };
}

interface TempArtistsResponse {
  artists: TempArtistDTO[];
  stats?: {
    totalArtists: number;
    totalMedia: number;
    totalVideos: number;
    totalImages: number;
  };
}

function TempArtistsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");

  const query = useQuery({
    queryKey: ["ops", "temp-artists"],
    queryFn: () => apiFetch<TempArtistsResponse>("/api/v1/admin/temp-artists"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/admin/temp-artists", {
        method: "POST",
        body: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          nickname: nickname.trim() || undefined,
          bio: bio.trim() || undefined,
        },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCreateOpen(false);
      setName("");
      setEmail("");
      setNickname("");
      setBio("");
      void queryClient.invalidateQueries({ queryKey: ["ops", "temp-artists"] });
    },
    onError: (err) => {
      Alert.alert("Creation Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/temp-artists/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "temp-artists"] });
    },
    onError: (err) => {
      Alert.alert("Delete Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const artists = query.data?.artists ?? [];
  const stats = query.data?.stats;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return artists;
    return artists.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        String(a.profile?.nickname ?? "").toLowerCase().includes(q)
    );
  }, [artists, search]);

  const confirmDelete = (artist: TempArtistDTO) => {
    Alert.alert("Delete Temporary Artist", `Remove ${artist.name} and their ingested profile?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(artist.id) },
    ]);
  };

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
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: colors.foreground }]}>
            Artist &amp; Media Ingestion
          </Text>
          <Text style={[styles.sub, { color: colors.mutedForeground }]}>
            Manage temporary artist profiles and ingested portfolio accounts.
          </Text>
        </View>
        <Button
          title="New"
          variant="primary"
          size="sm"
          onPress={() => setCreateOpen(true)}
          leftIcon={<Plus size={14} color="#FFFFFF" />}
        />
      </View>

      {stats ? (
        <View style={styles.statsRow}>
          <Card style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.foreground }]}>
              {stats.totalArtists}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Artists</Text>
          </Card>
          <Card style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.foreground }]}>{stats.totalMedia}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Total Media</Text>
          </Card>
          <Card style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.foreground }]}>
              {stats.totalVideos}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Reels</Text>
          </Card>
        </View>
      ) : null}

      <View
        style={[
          styles.searchWrap,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Search size={15} color={colors.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search temporary artists..."
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: colors.foreground }]}
        />
      </View>

      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={86} borderRadius={Radii.xl} />
          <Skeleton height={86} borderRadius={Radii.xl} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={24} color={colors.primary} />}
          title="No temporary artists"
          description="Tap New to create a temporary artist profile for content ingestion."
        />
      ) : (
        filtered.map((artist) => (
          <Card key={artist.id} style={styles.card}>
            <View style={styles.row}>
              <Avatar
                uri={artist.profile?.avatarUrl || artist.image}
                name={artist.name}
                size={44}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
                  {artist.name}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {artist.profile?.nickname ? `@${artist.profile.nickname} · ` : ""}
                  {artist.email}
                </Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                  <Badge
                    label={`${artist._count?.artworks ?? 0} uploads`}
                    variant="outline"
                  />
                </View>
              </View>
              <Pressable
                onPress={() => confirmDelete(artist)}
                style={[styles.deleteBtn, { backgroundColor: colors.destructiveSoft }]}
              >
                <Trash2 size={15} color={colors.destructive} />
              </Pressable>
            </View>
          </Card>
        ))
      )}

      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Create Temporary Artist
            </Text>
            <Input label="Full Name" value={name} onChangeText={setName} placeholder="Jane Doe" />
            <Input
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="artist@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              label="Nickname / Handle (optional)"
              value={nickname}
              onChangeText={setNickname}
              placeholder="janedoe_art"
              autoCapitalize="none"
            />
            <Input
              label="Short Bio (optional)"
              value={bio}
              onChangeText={setBio}
              placeholder="Visual artist based in Nairobi..."
            />
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setCreateOpen(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Create Profile"
                variant="primary"
                size="sm"
                loading={createMutation.isPending}
                disabled={!name.trim() || !email.trim()}
                onPress={() => createMutation.mutate()}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsTempArtistsScreen() {
  return (
    <OperationsPinGuard>
      <TempArtistsBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statBox: {
    flex: 1,
    padding: 12,
    alignItems: "center",
  },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
  },
  card: {
    padding: 13,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  name: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    padding: 18,
    gap: 10,
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    marginBottom: 2,
  },
  modalActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
});
