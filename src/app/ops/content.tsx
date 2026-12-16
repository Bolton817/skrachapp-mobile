import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Check, FileWarning, Trash2, X } from "lucide-react-native";
import React, { useState } from "react";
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
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

type MediaStatusFilter = "PENDING" | "LIVE" | "REJECTED" | "ALL";

interface MediaModerationItem {
  id: string;
  title: string | null;
  type: "IMAGE" | "VIDEO" | string;
  status: string;
  mediaUrl: string;
  description: string | null;
  category: string | null;
  moderationMessage: string | null;
  author?: { name?: string; email?: string } | null;
}

function ContentModerationBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [status, setStatus] = useState<MediaStatusFilter>("PENDING");
  const [rejectTarget, setRejectTarget] = useState<MediaModerationItem | null>(null);
  const [reason, setReason] = useState("");

  const query = useQuery({
    queryKey: ["ops", "content", status],
    queryFn: () =>
      apiFetch<{ media: MediaModerationItem[] }>(
        status === "ALL"
          ? "/api/v1/admin/content/media"
          : `/api/v1/admin/content/media?status=${status}`
      ),
  });

  const moderateMutation = useMutation({
    mutationFn: ({
      id,
      nextStatus,
      message,
    }: {
      id: string;
      nextStatus: "LIVE" | "REJECTED";
      message?: string;
    }) =>
      apiFetch(`/api/v1/admin/content/media/${id}`, {
        method: "PATCH",
        body: { status: nextStatus, message },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRejectTarget(null);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["ops", "content"] });
    },
    onError: (err) => {
      Alert.alert(
        "Moderation Failed",
        err instanceof ApiError ? err.message : "Could not moderate media."
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/content/media/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "content"] });
    },
    onError: (err) => {
      Alert.alert("Delete Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const items = query.data?.media ?? [];
  const tabs: MediaStatusFilter[] = ["PENDING", "LIVE", "REJECTED", "ALL"];

  const confirmDelete = (item: MediaModerationItem) => {
    Alert.alert("Delete Media", `Permanently delete "${item.title || "this post"}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(item.id) },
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
      <View>
        <Text style={[styles.heading, { color: colors.foreground }]}>Content Moderation</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Audit and moderate community artworks and video reels.
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => {
          const active = status === t;
          return (
            <Pressable
              key={t}
              onPress={() => setStatus(t)}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                {t}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={135} borderRadius={Radii.xl} />
          <Skeleton height={135} borderRadius={Radii.xl} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileWarning size={24} color={colors.primary} />}
          title="Moderation queue is clear"
          description="No community media items match this filter."
        />
      ) : (
        items.map((art) => (
          <Card key={art.id} style={styles.card}>
            <View style={styles.row}>
              <Image
                source={{
                  uri:
                    (art.type === "VIDEO"
                      ? getVideoPosterUrl(art.mediaUrl, 240)
                      : optimizeImageUrl(art.mediaUrl, { width: 240 })) ?? undefined,
                }}
                style={[styles.thumb, { backgroundColor: colors.muted }]}
                contentFit="cover"
              />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {art.title || "Untitled Artwork"}
                  </Text>
                  <Badge
                    label={art.status}
                    variant={
                      art.status === "LIVE"
                        ? "success"
                        : art.status === "REJECTED"
                          ? "destructive"
                          : "warning"
                    }
                  />
                </View>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  By {art.author?.name || "Creator"} · {art.type}
                </Text>
                {art.description ? (
                  <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={2}>
                    {art.description}
                  </Text>
                ) : null}
                {art.moderationMessage ? (
                  <Text style={[styles.note, { color: colors.destructive }]}>
                    Note: {art.moderationMessage}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.actions}>
              {art.status !== "LIVE" ? (
                <Button
                  title="Approve Live"
                  variant="secondary"
                  size="sm"
                  loading={moderateMutation.isPending}
                  onPress={() => moderateMutation.mutate({ id: art.id, nextStatus: "LIVE" })}
                  leftIcon={<Check size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
              ) : null}
              {art.status !== "REJECTED" ? (
                <Button
                  title="Reject"
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    setRejectTarget(art);
                    setReason("");
                  }}
                  leftIcon={<X size={14} color={colors.destructive} />}
                  style={{ flex: 1 }}
                />
              ) : null}
              <Pressable
                onPress={() => confirmDelete(art)}
                style={[
                  styles.deleteBtn,
                  { backgroundColor: colors.destructiveSoft, borderColor: colors.border },
                ]}
              >
                <Trash2 size={15} color={colors.destructive} />
              </Pressable>
            </View>
          </Card>
        ))
      )}

      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Decline Community Media
            </Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Optional reason shown to the creator..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={3}
              style={[
                styles.reasonInput,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
            <View style={styles.actions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setRejectTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Decline Post"
                variant="destructive"
                size="sm"
                loading={moderateMutation.isPending}
                onPress={() => {
                  if (!rejectTarget) return;
                  moderateMutation.mutate({
                    id: rejectTarget.id,
                    nextStatus: "REJECTED",
                    message: reason.trim() || undefined,
                  });
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsContentModerationScreen() {
  return (
    <OperationsPinGuard>
      <ContentModerationBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: 12,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  tabs: {
    gap: 8,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    padding: 13,
    gap: 11,
  },
  row: {
    flexDirection: "row",
    gap: 11,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: Radii.md,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
    lineHeight: 17,
  },
  note: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    borderWidth: 1,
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
    gap: 12,
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: "800",
  },
  reasonInput: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 11,
    minHeight: 84,
    textAlignVertical: "top",
    fontSize: 13.5,
  },
});
