import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Badge, BottomSheetModal, Button, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";
import type { PublicProductDTO } from "@/types/api";

interface ShopCatalogResponse {
  products: PublicProductDTO[];
  categories?: string[];
  total?: number;
}

interface CartSummaryResponse {
  cartItems: Array<{ id: string; quantity: number }>;
}

type SortOption = "newest" | "price_asc" | "price_desc";

export default function ShopTabScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const [searchText, setSearchText] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState<string>("ALL");
  const [sort, setSort] = useState<SortOption>("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(searchText.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchText]);

  const queryParams = new URLSearchParams();
  if (debouncedQ) queryParams.set("q", debouncedQ);
  if (category && category !== "ALL") queryParams.set("category", category);
  if (sort !== "newest") queryParams.set("sort", sort);
  if (inStockOnly) queryParams.set("inStock", "true");

  const productsQuery = useQuery({
    queryKey: ["shop", "products", debouncedQ, category, sort, inStockOnly],
    queryFn: () =>
      apiFetch<ShopCatalogResponse>(`/api/v1/shop/products?${queryParams.toString()}`),
  });

  const cartQuery = useQuery({
    queryKey: ["shop", "cart"],
    queryFn: () => apiFetch<CartSummaryResponse>("/api/v1/shop/cart"),
  });

  const products = productsQuery.data?.products ?? [];
  const categories = ["ALL", ...(productsQuery.data?.categories ?? [])];
  const cartCount = (cartQuery.data?.cartItems ?? []).reduce(
    (sum, item) => sum + (item.quantity || 0),
    0
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={productsQuery.isRefetching}
            onRefresh={() => {
              void Promise.all([productsQuery.refetch(), cartQuery.refetch()]);
            }}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Bar */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: colors.foreground }]}>SkrachShop</Text>
            <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
              Curated originals, prints & studio collectibles
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel="My Orders"
              onPress={() => router.push("/orders")}
              style={[styles.iconBtn, { backgroundColor: colors.muted }]}
            >
              <Package size={18} color={colors.foreground} />
            </Pressable>

            <Pressable
              accessibilityLabel="Shopping Cart"
              onPress={() => router.push("/shop/cart")}
              style={[styles.iconBtn, { backgroundColor: colors.primary }]}
            >
              <ShoppingCart size={18} color="#FFFFFF" />
              {cartCount > 0 ? (
                <View style={[styles.cartBadge, { backgroundColor: colors.foreground }]}>
                  <Text style={[styles.cartBadgeText, { color: colors.background }]}>
                    {cartCount > 99 ? "99+" : cartCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Search + Filter */}
        <View style={styles.searchRow}>
          <View style={{ flex: 1 }}>
            <Input
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Search prints, paintings, merch..."
              leftSlot={<Search size={16} color={colors.mutedForeground} />}
              rightSlot={
                searchText.length > 0 ? (
                  <Pressable onPress={() => setSearchText("")}>
                    <X size={15} color={colors.mutedForeground} />
                  </Pressable>
                ) : null
              }
            />
          </View>
          <Pressable
            accessibilityLabel="Filter & Sort"
            onPress={() => setFilterOpen(true)}
            style={[
              styles.filterBtn,
              {
                backgroundColor:
                  sort !== "newest" || inStockOnly ? colors.primarySoft : colors.card,
                borderColor:
                  sort !== "newest" || inStockOnly ? colors.primary : colors.border,
              },
            ]}
          >
            <SlidersHorizontal
              size={18}
              color={sort !== "newest" || inStockOnly ? colors.primary : colors.foreground}
            />
          </Pressable>
        </View>

        {/* Category Chips */}
        {categories.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {categories.map((cat) => {
              const active = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {cat === "ALL" ? "All Items" : cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Product Grid */}
        {productsQuery.isLoading ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.gridItem}>
                <Skeleton height={210} borderRadius={Radii.lg} />
              </View>
            ))}
          </View>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={24} color={colors.primary} />}
            title="No products found"
            description="Try clearing your search or category filter to browse all SkrachShop items."
            actionLabel={debouncedQ || category !== "ALL" ? "Reset Filters" : undefined}
            onAction={() => {
              setSearchText("");
              setCategory("ALL");
              setSort("newest");
              setInStockOnly(false);
            }}
          />
        ) : (
          <View style={styles.grid}>
            {products.map((product) => {
              const lowStock =
                product.inStock && product.totalAvailableQuantity <= 3;

              return (
                <Pressable
                  key={product.id}
                  onPress={() => router.push(`/shop/${product.slug}`)}
                  style={[
                    styles.gridItem,
                    styles.productCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.imageWrap, { backgroundColor: colors.muted }]}>
                    <Image
                      source={{
                        uri:
                          optimizeImageUrl(product.primaryImageUrl, { width: 480 }) ??
                          undefined,
                      }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={200}
                    />
                    <View style={styles.stockTag}>
                      <Badge
                        label={
                          !product.inStock
                            ? "Sold Out"
                            : lowStock
                              ? `${product.totalAvailableQuantity} left`
                              : "In Stock"
                        }
                        variant={
                          !product.inStock
                            ? "destructive"
                            : lowStock
                              ? "warning"
                              : "success"
                        }
                      />
                    </View>
                  </View>

                  <View style={styles.productBody}>
                    {product.category ? (
                      <Text
                        numberOfLines={1}
                        style={[styles.categoryText, { color: colors.mutedForeground }]}
                      >
                        {product.category}
                      </Text>
                    ) : null}
                    <Text
                      numberOfLines={2}
                      style={[styles.productTitle, { color: colors.foreground }]}
                    >
                      {product.title}
                    </Text>
                    <Text style={[styles.priceText, { color: colors.primary }]}>
                      {formatMoney(product.minPriceCents, product.currency)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Filter & Sort Sheet */}
      <BottomSheetModal
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Sort & Filter"
      >
        <View style={{ gap: 14 }}>
          <Text style={[styles.sheetLabel, { color: colors.foreground }]}>Sort by</Text>
          <View style={styles.sortRow}>
            {(
              [
                { value: "newest", label: "Newest" },
                { value: "price_asc", label: "Price: Low → High" },
                { value: "price_desc", label: "Price: High → Low" },
              ] as const
            ).map((opt) => {
              const active = sort === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setSort(opt.value)}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.muted,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sortChipText,
                      { color: active ? colors.primary : colors.foreground },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => setInStockOnly((prev) => !prev)}
            style={[
              styles.toggleRow,
              { backgroundColor: colors.muted, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.toggleLabel, { color: colors.foreground }]}>
              Show in-stock items only
            </Text>
            <Badge
              label={inStockOnly ? "ON" : "OFF"}
              variant={inStockOnly ? "primary" : "outline"}
            />
          </Pressable>

          <Button
            title="Apply"
            variant="primary"
            fullWidth
            onPress={() => setFilterOpen(false)}
          />
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  heading: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 12.5,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cartBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipsRow: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  gridItem: {
    width: "48%",
  },
  productCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 1,
    position: "relative",
  },
  stockTag: {
    position: "absolute",
    top: 8,
    left: 8,
  },
  productBody: {
    padding: 10,
    gap: 4,
  },
  categoryText: {
    fontSize: 10.5,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  productTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    lineHeight: 18,
  },
  priceText: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },
  sheetLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  sortRow: {
    gap: 8,
  },
  sortChip: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  sortChipText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  toggleLabel: {
    fontSize: 13.5,
    fontWeight: "600",
  },
});
