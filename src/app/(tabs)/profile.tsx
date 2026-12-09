import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Bookmark,
  Camera,
  Edit3,
  Heart,
  MapPin,
  Play,
  Settings,
  Share2,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { uploadLocalFileToR2 } from "@/lib/r2-upload";
import { BrandColors, Radii, Spacing } from "@/theme/tokens";
import type { MediaItemDTO, UserProfileDTO } from "@/types/api";

interface EngagedMediaResponse {
  liked: MediaItemDTO[];
  saved: MediaItemDTO[];
  shared: MediaItemDTO[];
  all: MediaItemDTO[];
}

type EngagementTab = "liked" | "saved" | "shared";

export default function ProfileTabScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { user, role, refreshSession } = useAppSession();

  const [activeTab, setActiveTab] = useState<EngagementTab>("liked");
  const [uploading, setUploading] = useState<"avatar" | "cover" | null>(null);

  const profileQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: () => apiFetch<{ profile: UserProfileDTO }>("/api/v1/users/me"),
  });

  const engagementQuery = useQuery({
    queryKey: ["users", "me", "engagement"],
    queryFn: () => apiFetch<EngagedMediaResponse>("/api/v1/users/me/engagement"),
  });

  const profileData = profileQuery.data?.profile;
  const displayName = profileData?.name || user?.name || "Skrach Art Member";
  const displayEmail = profileData?.email || user?.email || "";
  const avatarUrl = profileData?.profile?.avatarUrl || profileData?.image || user?.image;
  const coverUrl = profileData?.profile?.coverPhoto;
  const nickname = profileData?.profile?.nickname;
  const bio = profileData?.profile?.bio;
  const address = profileData?.profile?.address;

  const handlePickAndUpload = async (kind: "avatar" | "cover") => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo Access Needed",
        "Please enable photo library permissions to update your profile image."
      );
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: kind === "avatar" ? [1, 1] : [16, 9],
      quality: 0.85,
    });

    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];

    setUploading(kind);
    try {
      const uploaded = await uploadLocalFileToR2({
        uri: asset.uri,
        scope: kind,
        fileName: asset.fileName ?? `${kind}-${Date.now()}.jpg`,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });

      await apiFetch(kind === "avatar" ? "/api/upload-avatar" : "/api/upload-cover", {
        method: "POST",
        body: { url: uploaded.publicUrl },
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users", "me"] }),
        refreshSession(),
      ]);
    } catch (err) {
      Alert.alert(
        "Upload Failed",
        err instanceof Error ? err.message : "Could not upload image. Please try again."
      );
    } finally {
      setUploading(null);
    }
  };

  const engagedItems = engagementQuery.data?.[activeTab] ?? [];
  const refreshing = profileQuery.isRefetching || engagementQuery.isRefetching;

  const onRefresh = () => {
    void Promise.all([profileQuery.refetch(), engagementQuery.refetch()]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Cover Banner */}
      <View style={styles.coverWrap}>
        {coverUrl ? (
          <Image source={{ uri: coverUrl }} style={styles.coverImage} contentFit="cover" />
        ) : (
          <LinearGradient
            colors={[BrandColors.burntOrange, BrandColors.sunsetLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.coverImage}
          />
        )}

        <Pressable
          accessibilityLabel="Change cover photo"
          disabled={Boolean(uploading)}
          onPress={() => handlePickAndUpload("cover")}
          style={styles.coverCamBtn}
        >
          {uploading === "cover" ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Camera size={16} color="#FFFFFF" />
          )}
        </Pressable>
      </View>

      <View style={styles.body}>
        {/* Avatar + Action Buttons */}
        <View style={styles.avatarRow}>
          <View style={styles.avatarWrap}>
            <Avatar
              uri={avatarUrl}
              name={displayName}
              size={84}
              ringColor={colors.background}
            />
            <Pressable
              accessibilityLabel="Change profile photo"
              disabled={Boolean(uploading)}
              onPress={() => handlePickAndUpload("avatar")}
              style={[
                styles.avatarCamBtn,
                { backgroundColor: colors.primary, borderColor: colors.background },
              ]}
            >
              {uploading === "avatar" ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Camera size={13} color="#FFFFFF" />
              )}
            </Pressable>
          </View>

          <View style={styles.headerActions}>
            <Button
              title="Edit Profile"
              variant="outline"
              size="sm"
              onPress={() => router.push("/profile/personal")}
              leftIcon={<Edit3 size={14} color={colors.foreground} />}
            />
            <Button
              title="Settings"
              variant="outline"
              size="sm"
              onPress={() => router.push("/settings")}
              leftIcon={<Settings size={14} color={colors.foreground} />}
            />
          </View>
        </View>

        {/* Identity & Bio */}
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.foreground }]}>{displayName}</Text>
            <Badge label={role} variant="primary" />
          </View>
          <Text style={[styles.handle, { color: colors.mutedForeground }]}>
            {nickname ? `@${nickname} · ${displayEmail}` : displayEmail}
          </Text>
          {bio ? (
            <Text style={[styles.bio, { color: colors.foreground }]}>{bio}</Text>
          ) : null}
          {address ? (
            <View style={styles.locationRow}>
              <MapPin size={13} color={colors.mutedForeground} />
              <Text style={[styles.locationText, { color: colors.mutedForeground }]}>
                {address}
              </Text>
            </View>
          ) : null}
        </View>

        {role === "USER" ? (
          <Button
            title="Apply to Become an Artist"
            variant="secondary"
            size="md"
            fullWidth
            onPress={() => router.push("/apply/artist")}
          />
        ) : role === "ARTIST" ? (
          <Button
            title="Open Artist Wallet"
            variant="outline"
            size="md"
            fullWidth
            onPress={() => router.push("/wallet")}
          />
        ) : null}

        {/* Synced Engagement History Tabs (Liked / Saved / Shared) */}
        <Card padded={false} style={styles.tabsCard}>
          <View style={[styles.tabBar, { borderBottomColor: colors.border }]}>
            {(
              [
                { key: "liked", label: "Liked", icon: Heart, count: engagementQuery.data?.liked.length ?? 0 },
                { key: "saved", label: "Saved", icon: Bookmark, count: engagementQuery.data?.saved.length ?? 0 },
                { key: "shared", label: "Shared", icon: Share2, count: engagementQuery.data?.shared.length ?? 0 },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              const Icon = tab.icon;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.tabBtn,
                    active && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
                  ]}
                >
                  <Icon
                    size={15}
                    color={active ? colors.primary : colors.mutedForeground}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      { color: active ? colors.primary : colors.mutedForeground },
                    ]}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.gridWrap}>
            {engagementQuery.isLoading ? (
              <View style={styles.grid}>
                <Skeleton width="31%" height={128} borderRadius={Radii.md} />
                <Skeleton width="31%" height={128} borderRadius={Radii.md} />
                <Skeleton width="31%" height={128} borderRadius={Radii.md} />
              </View>
            ) : engagedItems.length === 0 ? (
              <EmptyState
                title={`No ${activeTab} artworks yet`}
                description="Artworks and reels you engage with on web or mobile sync here automatically."
              />
            ) : (
              <View style={styles.grid}>
                {engagedItems.map((item) => (
                  <View
                    key={`${activeTab}-${item.id}`}
                    style={[styles.tile, { backgroundColor: colors.muted }]}
                  >
                    <Image
                      source={{ uri: item.mediaUrl }}
                      style={styles.tileImage}
                      contentFit="cover"
                    />
                    {item.type === "VIDEO" ? (
                      <View style={styles.videoBadge}>
                        <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Spacing.bottomNavClearance,
  },
  coverWrap: {
    height: 148,
    width: "100%",
    position: "relative",
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  coverCamBtn: {
    position: "absolute",
    right: 14,
    bottom: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: -42,
  },
  avatarWrap: {
    position: "relative",
  },
  avatarCamBtn: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 2,
  },
  identity: {
    gap: 4,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  name: {
    fontSize: 21,
    fontWeight: "800",
  },
  handle: {
    fontSize: 13,
  },
  bio: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  locationText: {
    fontSize: 12.5,
  },
  tabsCard: {
    overflow: "hidden",
  },
  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 12,
  },
  tabLabel: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  gridWrap: {
    padding: Spacing.md,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tile: {
    width: "31.5%",
    aspectRatio: 3 / 4,
    borderRadius: Radii.md,
    overflow: "hidden",
    position: "relative",
  },
  tileImage: {
    width: "100%",
    height: "100%",
  },
  videoBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.58)",
    alignItems: "center",
    justifyContent: "center",
  },
});
