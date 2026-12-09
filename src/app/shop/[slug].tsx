import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Check,
  Minus,
  Play,
  Plus,
  Share2,
  ShoppingCart,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Dimensions,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { getVideoPosterUrl, optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";
import type { PublicProductDTO } from "@/types/api";

const SCREEN_WIDTH = Dimensions.get("window").width;

export default function ProductDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [mediaIndex, setMediaIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [addedBanner, setAddedBanner] = useState(false);

  const query = useQuery({
    queryKey: ["shop", "product", slug],
    queryFn: () =>
      apiFetch<{ product: PublicProductDTO }>(
        `/api/v1/shop/products/${encodeURIComponent(slug || "")}`
      ),
    enabled: Boolean(slug),
  });

  const product = query.data?.product;

  useEffect(() => {
    if (!product) return;
    const defaultVariant =
      product.variants.find((v) => v.isDefault && v.availableQuantity > 0) ??
      product.variants.find((v) => v.availableQuantity > 0) ??
      product.variants[0];
    if (defaultVariant?.options) {
      setSelectedOptions(defaultVariant.options);
    }
  }, [product]);

  const activeVariant = useMemo(() => {
    if (!product?.variants?.length) return null;
    const exact = product.variants.find((variant) =>
      Object.entries(selectedOptions).every(
        ([key, val]) => variant.options?.[key] === val
      )
    );
    return exact ?? product.variants.find((v) => v.isDefault) ?? product.variants[0];
  }, [product, selectedOptions]);

  const maxQty = Math.max(1, activeVariant?.availableQuantity ?? 1);

  useEffect(() => {
    setQuantity((q) => Math.min(q, maxQty));
  }, [maxQty]);

  const addToCartMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/shop/cart/items", {
        method: "POST",
        body: {
          productId: product!.id,
          variantId: activeVariant?.id,
          quantity,
        },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setAddedBanner(true);
      void queryClient.invalidateQueries({ queryKey: ["shop", "cart"] });
      setTimeout(() => setAddedBanner(false), 3500);
    },
    onError: (err) => {
      Alert.alert(
        "Could not add to cart",
        err instanceof ApiError ? err.message : "Please try again."
      );
    },
  });

  const handleShare = async () => {
    if (!product) return;
    await Share.share({
      title: product.title,
      message: `${product.title} on SkrachShop — ${APP_CONFIG.apiBaseUrl}/app/shop/${product.slug}`,
    });
  };

  if (query.isLoading) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <Skeleton height={320} borderRadius={Radii.xl} />
        <Skeleton height={28} width="75%" />
        <Skeleton height={120} borderRadius={Radii.lg} />
      </ScrollView>
    );
  }

  if (!product) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          title="Product not found"
          description="This item may have been sold out or removed from SkrachShop."
        />
      </View>
    );
  }

  const gallery =
    product.media.length > 0
      ? product.media
      : product.primaryImageUrl
        ? [
            {
              id: "primary",
              type: "IMAGE" as const,
              url: product.primaryImageUrl,
              thumbnailUrl: product.primaryImageUrl,
              sortOrder: 0,
              isPrimary: true,
            },
          ]
        : [];

  const priceCents = activeVariant?.priceCents ?? product.minPriceCents;
  const inStock = (activeVariant?.availableQuantity ?? 0) > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Swipeable Media Carousel */}
        <View style={[styles.carouselWrap, { backgroundColor: colors.muted }]}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
              setMediaIndex(idx);
            }}
          >
            {gallery.map((m) => {
              const src =
                m.type === "VIDEO"
                  ? m.thumbnailUrl || getVideoPosterUrl(m.url, 900)
                  : optimizeImageUrl(m.url, { width: 960 });
              return (
                <View key={m.id} style={{ width: SCREEN_WIDTH, height: SCREEN_WIDTH * 0.92 }}>
                  <Image
                    source={{ uri: src ?? undefined }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  {m.type === "VIDEO" ? (
                    <View style={styles.videoPill}>
                      <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
                      <Text style={styles.videoPillText}>Video Preview</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          {gallery.length > 1 ? (
            <View style={styles.dots}>
              {gallery.map((m, idx) => (
                <View
                  key={m.id}
                  style={[
                    styles.dot,
                    {
                      width: idx === mediaIndex ? 18 : 6,
                      backgroundColor:
                        idx === mediaIndex ? colors.primary : "rgba(255,255,255,0.6)",
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <View style={styles.topMeta}>
            {product.category ? <Badge label={product.category} variant="outline" /> : null}
            <Badge
              label={
                inStock
                  ? `${activeVariant?.availableQuantity ?? product.totalAvailableQuantity} available`
                  : "Out of Stock"
              }
              variant={inStock ? "success" : "destructive"}
            />
            <Pressable onPress={handleShare} style={{ marginLeft: "auto" }}>
              <Share2 size={18} color={colors.foreground} />
            </Pressable>
          </View>

          <Text style={[styles.title, { color: colors.foreground }]}>{product.title}</Text>
          <Text style={[styles.price, { color: colors.primary }]}>
            {formatMoney(priceCents, product.currency)}
          </Text>

          {addedBanner ? (
            <View style={[styles.addedBox, { backgroundColor: colors.successSoft }]}>
              <Check size={16} color={colors.success} />
              <Text style={[styles.addedText, { color: colors.success }]}>
                Added to your SkrachShop cart!
              </Text>
              <Pressable onPress={() => router.push("/shop/cart")}>
                <Text style={[styles.viewCartLink, { color: colors.primary }]}>
                  View Cart →
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Option Selectors */}
          {product.options.length > 0 ? (
            <Card style={{ gap: 14 }}>
              {product.options.map((opt) => (
                <View key={opt.id} style={{ gap: 8 }}>
                  <Text style={[styles.optName, { color: colors.foreground }]}>
                    {opt.name}
                  </Text>
                  <View style={styles.optRow}>
                    {opt.values.map((val) => {
                      const active = selectedOptions[opt.name] === val;
                      return (
                        <Pressable
                          key={val}
                          onPress={() =>
                            setSelectedOptions((prev) => ({ ...prev, [opt.name]: val }))
                          }
                          style={[
                            styles.optChip,
                            {
                              backgroundColor: active ? colors.primarySoft : colors.muted,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.optChipText,
                              { color: active ? colors.primary : colors.foreground },
                            ]}
                          >
                            {val}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </Card>
          ) : null}

          {/* Quantity Stepper */}
          <Card style={styles.qtyCard}>
            <Text style={[styles.optName, { color: colors.foreground }]}>Quantity</Text>
            <View style={styles.stepper}>
              <Pressable
                disabled={quantity <= 1}
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                style={[styles.stepBtn, { backgroundColor: colors.muted }]}
              >
                <Minus size={16} color={colors.foreground} />
              </Pressable>
              <Text style={[styles.qtyNum, { color: colors.foreground }]}>{quantity}</Text>
              <Pressable
                disabled={quantity >= maxQty}
                onPress={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                style={[styles.stepBtn, { backgroundColor: colors.muted }]}
              >
                <Plus size={16} color={colors.foreground} />
              </Pressable>
            </View>
          </Card>

          {/* Description */}
          <Card>
            <Text style={[styles.optName, { color: colors.foreground, marginBottom: 6 }]}>
              About this Item
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {product.description}
            </Text>
          </Card>
        </View>
      </ScrollView>

      {/* Sticky Add to Cart Footer */}
      <View
        style={[
          styles.stickyFooter,
          { backgroundColor: colors.card, borderTopColor: colors.border },
        ]}
      >
        <View>
          <Text style={[styles.footerLabel, { color: colors.mutedForeground }]}>Total</Text>
          <Text style={[styles.footerPrice, { color: colors.foreground }]}>
            {formatMoney(priceCents * quantity, product.currency)}
          </Text>
        </View>
        <Button
          title={inStock ? "Add to Cart" : "Out of Stock"}
          variant="primary"
          size="lg"
          disabled={!inStock}
          loading={addToCartMutation.isPending}
          onPress={() => addToCartMutation.mutate()}
          leftIcon={<ShoppingCart size={16} color="#FFFFFF" />}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  carouselWrap: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * 0.92,
    position: "relative",
  },
  videoPill: {
    position: "absolute",
    bottom: 14,
    left: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.62)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  videoPillText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "700",
  },
  dots: {
    position: "absolute",
    bottom: 12,
    alignSelf: "center",
    flexDirection: "row",
    gap: 5,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  body: {
    padding: Spacing.lg,
    gap: 14,
  },
  topMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  price: {
    fontSize: 20,
    fontWeight: "800",
  },
  addedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
  },
  addedText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
  },
  viewCartLink: {
    fontSize: 13,
    fontWeight: "800",
  },
  optName: {
    fontSize: 14,
    fontWeight: "700",
  },
  optRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  optChipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  qtyCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyNum: {
    fontSize: 16,
    fontWeight: "800",
    minWidth: 22,
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
  },
  stickyFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 26,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  footerLabel: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  footerPrice: {
    fontSize: 17,
    fontWeight: "800",
  },
});
