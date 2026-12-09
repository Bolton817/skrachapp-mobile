import { usePathname } from "expo-router";
import { PlaySquare, Radio, RefreshCw } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArtistsDirectoryView } from "@/components/media/ArtistsDirectoryView";
import { CommentsSheet } from "@/components/media/CommentsSheet";
import { ReelCard } from "@/components/media/ReelCard";
import { apiFetch } from "@/lib/api-client";
import { BrandColors } from "@/theme/tokens";
import type { MediaItemDTO } from "@/types/api";

const MEDIA_TABS = ["Top", "Artists", "Reels", "Live", "Photos"] as const;
type MediaTab = (typeof MEDIA_TABS)[number];

interface FeedResponse {
  data: MediaItemDTO[];
  nextCursor?: string | null;
  isEnd?: boolean;
}

function tabToFeedType(tab: MediaTab): "TOP" | "VIDEO" | "IMAGE" | undefined {
  if (tab === "Top") return "TOP";
  if (tab === "Reels") return "VIDEO";
  if (tab === "Photos") return "IMAGE";
  return undefined;
}

export default function MediaTabScreen() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const isTabFocused = pathname === "/media" || pathname === "/(tabs)/media";

  const [activeTab, setActiveTab] = useState<MediaTab>("Reels");
  const [viewportHeight, setViewportHeight] = useState(() => Dimensions.get("window").height);
  const [items, setItems] = useState<MediaItemDTO[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isEnd, setIsEnd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [commentMediaId, setCommentMediaId] = useState<string | null>(null);
  const [commentDeltas, setCommentDeltas] = useState<Record<string, number>>({});

  const seenIdsRef = useRef<string[]>([]);

  const loadFeed = useCallback(async (tab: MediaTab, reset: boolean) => {
    if (tab === "Artists") return;

    if (reset) {
      setLoading(true);
      seenIdsRef.current = [];
      setActiveIndex(0);
    } else {
      setLoadingMore(true);
    }

    try {
      const feedType = tabToFeedType(tab);
      const res = await apiFetch<FeedResponse>("/api/v1/media", {
        method: "POST",
        body: {
          type: feedType,
          cursor: reset ? undefined : cursor,
          take: 8,
          seenIds: reset ? [] : seenIdsRef.current.slice(-300),
        },
      });

      const incoming = Array.isArray(res.data) ? res.data : [];
      if (reset) {
        setItems(incoming);
        seenIdsRef.current = incoming.map((m) => m.id);
      } else {
        setItems((prev) => {
          const existing = new Set(prev.map((m) => m.id));
          const unique = incoming.filter((m) => !existing.has(m.id));
          return [...prev, ...unique];
        });
        seenIdsRef.current = [...seenIdsRef.current, ...incoming.map((m) => m.id)];
      }

      setCursor(res.nextCursor ?? null);
      setIsEnd(Boolean(res.isEnd || !res.nextCursor || incoming.length === 0));
    } catch {
      if (reset) setItems([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [cursor]);

  useEffect(() => {
    if (activeTab !== "Artists") {
      void loadFeed(activeTab, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      const first = viewableItems[0];
      if (first && typeof first.index === "number") {
        setActiveIndex(first.index);
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
  }).current;

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (h > 200) setViewportHeight(h);
      }}
    >
      {/* Floating Media Hub Top Tabs */}
      <View
        pointerEvents="box-none"
        style={[styles.topTabsWrap, { paddingTop: insets.top + 8 }]}
      >
        <View style={styles.topTabs}>
          {MEDIA_TABS.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={styles.tabItem}
              >
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab}
                </Text>
                {isActive ? <View style={styles.underline} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {activeTab === "Artists" ? (
        <ArtistsDirectoryView />
      ) : loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={BrandColors.burntOrange} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIcon}>
            {activeTab === "Live" ? (
              <Radio size={28} color={BrandColors.burntOrange} />
            ) : (
              <PlaySquare size={28} color={BrandColors.burntOrange} />
            )}
          </View>
          <Text style={styles.emptyTitle}>
            {activeTab === "Live" ? "No live streams right now" : `No ${activeTab.toLowerCase()} yet`}
          </Text>
          <Text style={styles.emptySub}>
            Pull or tap refresh to check for newly approved community artworks.
          </Text>
          <Pressable
            onPress={() => void loadFeed(activeTab, true)}
            style={styles.retryBtn}
          >
            <RefreshCw size={15} color="#FFFFFF" />
            <Text style={styles.retryText}>Refresh</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={viewportHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          windowSize={3}
          maxToRenderPerBatch={2}
          removeClippedSubviews
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!isEnd && !loadingMore && !loading) {
              void loadFeed(activeTab, false);
            }
          }}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={BrandColors.burntOrange} />
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <ReelCard
              item={item}
              height={viewportHeight}
              isActive={isTabFocused && index === activeIndex}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((prev) => !prev)}
              onOpenComments={(id) => setCommentMediaId(id)}
              commentDelta={commentDeltas[item.id] ?? 0}
            />
          )}
        />
      )}

      <CommentsSheet
        mediaId={commentMediaId}
        visible={Boolean(commentMediaId)}
        onClose={() => setCommentMediaId(null)}
        onCommentAdded={(id) => {
          setCommentDeltas((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },
  topTabsWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    alignItems: "center",
  },
  topTabs: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  tabItem: {
    alignItems: "center",
    gap: 4,
  },
  tabLabel: {
    color: "rgba(255, 255, 255, 0.65)",
    fontSize: 14,
    fontWeight: "600",
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  tabLabelActive: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  underline: {
    height: 2.5,
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 2,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 80,
    gap: 10,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(224, 90, 54, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  emptySub: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: BrandColors.burntOrange,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  retryText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "700",
  },
  footerLoader: {
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000000",
  },
});
