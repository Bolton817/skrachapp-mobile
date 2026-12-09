import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  Bookmark,
  Heart,
  MessageCircle,
  Music,
  Pause,
  Play,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { optimizeImageUrl } from "@/lib/media-url";
import { BrandColors } from "@/theme/tokens";
import type { MediaItemDTO } from "@/types/api";

export interface ReelCardProps {
  item: MediaItemDTO;
  height: number;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenComments: (mediaId: string) => void;
  commentDelta?: number;
}

function formatCount(n?: number): string {
  const val = Math.max(0, n ?? 0);
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(val);
}

function NativeReelVideo({
  uri,
  shouldPlay,
  isMuted,
}: {
  uri: string;
  shouldPlay: boolean;
  isMuted: boolean;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = isMuted;
  });

  useEffect(() => {
    player.muted = isMuted;
  }, [player, isMuted]);

  useEffect(() => {
    if (shouldPlay) {
      player.play();
    } else {
      player.pause();
    }
  }, [player, shouldPlay]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

export function ReelCard({
  item,
  height,
  isActive,
  isMuted,
  onToggleMute,
  onOpenComments,
  commentDelta = 0,
}: ReelCardProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();

  const isVideo = item.type === "VIDEO";
  const [userPaused, setUserPaused] = useState(false);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [likesCount, setLikesCount] = useState(item.likes ?? 0);
  const [savedCount, setSavedCount] = useState(item.saved ?? 0);
  const [sharesCount, setSharesCount] = useState(item.shares ?? 0);
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [playIndicator, setPlayIndicator] = useState<"play" | "pause" | null>(null);

  const lastTapRef = useRef<number>(0);
  const singleTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);

  useEffect(() => {
    if (!isActive) {
      setUserPaused(false);
    }
  }, [isActive]);

  const heartAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
    opacity: heartOpacity.value,
  }));

  const triggerHeartBurst = () => {
    heartOpacity.value = 1;
    heartScale.value = 0.2;
    heartScale.value = withSequence(
      withSpring(1.25, { damping: 12, stiffness: 240 }),
      withTiming(1, { duration: 120 }),
      withTiming(1.5, { duration: 280 })
    );
    heartOpacity.value = withSequence(
      withTiming(1, { duration: 220 }),
      withTiming(0, { duration: 320 })
    );
  };

  const toggleLike = async (forceLike = false) => {
    if (forceLike && liked) {
      triggerHeartBurst();
      return;
    }

    const nextLiked = forceLike ? true : !liked;
    setLiked(nextLiked);
    setLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (nextLiked) triggerHeartBurst();

    try {
      const res = await apiFetch<{ data: { liked: boolean } }>(
        `/api/v1/media/${item.id}/engage`,
        { method: "POST", body: { action: "LIKE" } }
      );
      if (typeof res?.data?.liked === "boolean" && res.data.liked !== nextLiked) {
        setLiked(res.data.liked);
      }
      void queryClient.invalidateQueries({ queryKey: ["users", "me", "engagement"] });
    } catch {
      setLiked(!nextLiked);
      setLikesCount((c) => Math.max(0, c + (nextLiked ? -1 : 1)));
    }
  };

  const toggleSave = async () => {
    const nextSaved = !saved;
    setSaved(nextSaved);
    setSavedCount((c) => Math.max(0, c + (nextSaved ? 1 : -1)));
    Haptics.selectionAsync().catch(() => {});

    try {
      const res = await apiFetch<{ data: { saved: boolean } }>(
        `/api/v1/media/${item.id}/engage`,
        { method: "POST", body: { action: "SAVE" } }
      );
      if (typeof res?.data?.saved === "boolean" && res.data.saved !== nextSaved) {
        setSaved(res.data.saved);
      }
      void queryClient.invalidateQueries({ queryKey: ["users", "me", "engagement"] });
    } catch {
      setSaved(!nextSaved);
      setSavedCount((c) => Math.max(0, c + (nextSaved ? -1 : 1)));
    }
  };

  const handleShare = async () => {
    Haptics.selectionAsync().catch(() => {});
    try {
      await Share.share({
        title: item.title || "Skrach Art Artwork",
        message: `${item.title || item.description || "Check out this artwork on Skrach Art"} — ${APP_CONFIG.apiBaseUrl}/app/media/${isVideo ? "reels" : "photos"}`,
      });
      setSharesCount((c) => c + 1);
      await apiFetch(`/api/v1/media/${item.id}/engage`, {
        method: "POST",
        body: { action: "SHARE" },
      });
      void queryClient.invalidateQueries({ queryKey: ["users", "me", "engagement"] });
    } catch {
      // User dismissed share sheet or network error
    }
  };

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (singleTapTimer.current) {
        clearTimeout(singleTapTimer.current);
        singleTapTimer.current = null;
      }
      void toggleLike(true);
      lastTapRef.current = 0;
      return;
    }

    lastTapRef.current = now;
    if (isVideo) {
      singleTapTimer.current = setTimeout(() => {
        setUserPaused((prev) => {
          const nextPaused = !prev;
          setPlayIndicator(nextPaused ? "pause" : "play");
          setTimeout(() => setPlayIndicator(null), 650);
          return nextPaused;
        });
      }, 260);
    }
  };

  const authorHandle = item.author?.profile?.nickname
    ? `@${item.author.profile.nickname}`
    : item.author?.name || "Artist";
  const authorAvatar = optimizeImageUrl(
    item.author?.profile?.avatarUrl || item.author?.image,
    { width: 120 }
  );

  return (
    <View style={[styles.container, { height }]}>
      <Pressable onPress={handleMediaTap} style={StyleSheet.absoluteFill}>
        {isVideo ? (
          <NativeReelVideo
            uri={item.mediaUrl}
            shouldPlay={isActive && !userPaused}
            isMuted={isMuted}
          />
        ) : (
          <Image
            source={{ uri: optimizeImageUrl(item.mediaUrl, { width: 1080 }) ?? item.mediaUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
          />
        )}
      </Pressable>

      {/* Top & bottom scrim gradients for legibility */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0.55)", "transparent", "transparent", "rgba(0,0,0,0.82)"]}
        locations={[0, 0.22, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Double-Tap Heart Burst */}
      <Animated.View pointerEvents="none" style={[styles.centerBurst, heartAnimatedStyle]}>
        <Heart size={96} color={BrandColors.burntOrange} fill={BrandColors.burntOrange} />
      </Animated.View>

      {/* Play/Pause Feedback Pill */}
      {playIndicator ? (
        <View pointerEvents="none" style={styles.playIndicator}>
          {playIndicator === "pause" ? (
            <Pause size={30} color="#FFFFFF" fill="#FFFFFF" />
          ) : (
            <Play size={30} color="#FFFFFF" fill="#FFFFFF" />
          )}
        </View>
      ) : null}

      {/* Right Action Rail */}
      <View style={[styles.rightRail, { bottom: Math.max(96, insets.bottom + 84) }]}>
        <Pressable
          onPress={() => item.author?.id && router.push(`/artists/${item.author.id}`)}
          style={styles.railBtn}
        >
          <Avatar
            uri={authorAvatar}
            name={item.author?.name || "Artist"}
            size={42}
            ringColor="#FFFFFF"
          />
        </Pressable>

        <Pressable onPress={() => void toggleLike(false)} style={styles.railBtn}>
          <Heart
            size={28}
            color={liked ? BrandColors.burntOrange : "#FFFFFF"}
            fill={liked ? BrandColors.burntOrange : "transparent"}
          />
          <Text style={styles.railCount}>{formatCount(likesCount)}</Text>
        </Pressable>

        <Pressable onPress={() => onOpenComments(item.id)} style={styles.railBtn}>
          <MessageCircle size={27} color="#FFFFFF" />
          <Text style={styles.railCount}>
            {formatCount((item.comments ?? 0) + commentDelta)}
          </Text>
        </Pressable>

        <Pressable onPress={() => void toggleSave()} style={styles.railBtn}>
          <Bookmark
            size={26}
            color={saved ? BrandColors.gold : "#FFFFFF"}
            fill={saved ? BrandColors.gold : "transparent"}
          />
          <Text style={styles.railCount}>{formatCount(savedCount)}</Text>
        </Pressable>

        <Pressable onPress={() => void handleShare()} style={styles.railBtn}>
          <Share2 size={25} color="#FFFFFF" />
          <Text style={styles.railCount}>{formatCount(sharesCount)}</Text>
        </Pressable>

        {isVideo ? (
          <Pressable onPress={onToggleMute} style={styles.muteBtn}>
            {isMuted ? (
              <VolumeX size={19} color="#FFFFFF" />
            ) : (
              <Volume2 size={19} color="#FFFFFF" />
            )}
          </Pressable>
        ) : null}
      </View>

      {/* Bottom Left Author & Caption Overlay */}
      <View style={[styles.bottomInfo, { bottom: Math.max(94, insets.bottom + 82) }]}>
        <Pressable
          onPress={() => item.author?.id && router.push(`/artists/${item.author.id}`)}
        >
          <Text style={styles.authorHandle}>{authorHandle}</Text>
        </Pressable>

        {item.title ? (
          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>
        ) : null}

        {item.description ? (
          <Pressable onPress={() => setExpandedDesc((prev) => !prev)}>
            <Text style={styles.description} numberOfLines={expandedDesc ? 6 : 2}>
              {item.description}
            </Text>
          </Pressable>
        ) : null}

        {item.audioTrack ? (
          <View style={styles.audioRow}>
            <Music size={12} color="#FFFFFF" />
            <Text style={styles.audioText} numberOfLines={1}>
              {item.audioTrack}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: "#000000",
    overflow: "hidden",
    position: "relative",
  },
  centerBurst: {
    position: "absolute",
    top: "42%",
    alignSelf: "center",
  },
  playIndicator: {
    position: "absolute",
    top: "45%",
    alignSelf: "center",
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(0,0,0,0.48)",
    alignItems: "center",
    justifyContent: "center",
  },
  rightRail: {
    position: "absolute",
    right: 12,
    alignItems: "center",
    gap: 18,
    zIndex: 20,
  },
  railBtn: {
    alignItems: "center",
    gap: 4,
  },
  railCount: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.75)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  muteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.52)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomInfo: {
    position: "absolute",
    left: 14,
    right: 78,
    gap: 5,
    zIndex: 20,
  },
  authorHandle: {
    color: "#FFFFFF",
    fontSize: 15.5,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  description: {
    color: "rgba(255,255,255,0.90)",
    fontSize: 13,
    lineHeight: 18,
  },
  audioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  audioText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: "600",
  },
});
