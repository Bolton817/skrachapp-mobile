import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Send } from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Avatar, BottomSheetModal } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

interface CommentRow {
  id: string;
  content: string;
  createdAt: string;
  user: {
    name: string;
    avatar: string;
  };
}

interface CommentsResponse {
  data: CommentRow[];
  nextCursor?: string;
}

export interface CommentsSheetProps {
  mediaId: string | null;
  visible: boolean;
  onClose: () => void;
  onCommentAdded?: (mediaId: string) => void;
}

function formatAge(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export function CommentsSheet({
  mediaId,
  visible,
  onClose,
  onCommentAdded,
}: CommentsSheetProps) {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const [draft, setDraft] = useState("");

  const query = useQuery({
    queryKey: ["media", "comments", mediaId],
    queryFn: () => apiFetch<CommentsResponse>(`/api/v1/media/${mediaId}/comments`),
    enabled: Boolean(visible && mediaId),
  });

  const postMutation = useMutation({
    mutationFn: (content: string) =>
      apiFetch(`/api/v1/media/${mediaId}/engage`, {
        method: "POST",
        body: { action: "COMMENT", content },
      }),
    onSuccess: () => {
      setDraft("");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      if (mediaId) {
        onCommentAdded?.(mediaId);
        void queryClient.invalidateQueries({ queryKey: ["media", "comments", mediaId] });
      }
    },
  });

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || !mediaId || postMutation.isPending) return;
    postMutation.mutate(clean);
  };

  const comments = query.data?.data ?? [];

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={`Comments (${comments.length})`}
    >
      <View style={styles.body}>
        {query.isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : comments.length === 0 ? (
          <View style={styles.centered}>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No comments yet. Be the first to share your thoughts!
            </Text>
          </View>
        ) : (
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id}
            style={styles.list}
            contentContainerStyle={{ gap: 14, paddingBottom: 12 }}
            renderItem={({ item }) => (
              <View style={styles.row}>
                <Avatar uri={item.user.avatar || null} name={item.user.name} size={34} />
                <View style={styles.rowBody}>
                  <View style={styles.rowHeader}>
                    <Text style={[styles.author, { color: colors.foreground }]}>
                      {item.user.name}
                    </Text>
                    <Text style={[styles.time, { color: colors.mutedForeground }]}>
                      {formatAge(item.createdAt)}
                    </Text>
                  </View>
                  <Text style={[styles.content, { color: colors.foreground }]}>
                    {item.content}
                  </Text>
                </View>
              </View>
            )}
          />
        )}

        <View
          style={[
            styles.composer,
            {
              backgroundColor: colors.inputBg,
              borderColor: colors.border,
            },
          ]}
        >
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Add a comment..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.input, { color: colors.foreground }]}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            maxLength={500}
          />
          <Pressable
            disabled={!draft.trim() || postMutation.isPending}
            onPress={handleSend}
            style={[
              styles.sendBtn,
              {
                backgroundColor: draft.trim() ? colors.primary : colors.muted,
              },
            ]}
          >
            {postMutation.isPending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Send
                size={15}
                color={draft.trim() ? "#FFFFFF" : colors.mutedForeground}
              />
            )}
          </Pressable>
        </View>
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 12,
  },
  centered: {
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: "center",
  },
  list: {
    maxHeight: 340,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  author: {
    fontSize: 13,
    fontWeight: "700",
  },
  time: {
    fontSize: 11.5,
  },
  content: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 5,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
