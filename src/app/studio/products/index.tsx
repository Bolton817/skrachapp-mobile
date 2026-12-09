import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Archive, Edit3, Plus, Send, ShoppingBag } from "lucide-react-native";
import React, { useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  type BadgeVariant,
} from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

interface ArtistProductDTO {
  id: string;
  title: string;
  slug: string;
  status: string;
  basePriceCents: number;
  currency: string;
  rejectionReason: string | null;
  media: Array<{ url: string; thumbnailUrl?: string | null; isPrimary?: boolean }>;
  variants: Array<{
    id: string;
    label: string;
    availableQuantity: number;
    priceCents: number;
  }>;
}

interface StudioProductsResponse {
  products: ArtistProductDTO[];
  salesSummary: {
    unitsSold: number;
    netEarningsCents: number;
  };
}

function productStatusVariant(status: string): BadgeVariant {
  if (status === "PUBLISHED" || status === "APPROVED") return "success";
  if (status === "PENDING") return "warning";
  if (status === "REJECTED") return "destructive";
  return "outline";
}

export default function StudioProductsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [stockTarget, setStockTarget] = useState<{
    productId: string;
    variantId: string;
    title: string;
    currentQty: number;
  } | null>(null);
  const [stockInput, setStockInput] = useState("");

  const query = useQuery({
    queryKey: ["studio", "products"],
    queryFn: () => apiFetch<StudioProductsResponse>("/api/v1/studio/products"),
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/studio/products/${id}/submit`, { method: "POST" }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["studio"] });
    },
    onError: (err) => {
      Alert.alert("Submit Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/studio/products/${id}/archive`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["studio"] });
    },
    onError: (err) => {
      Alert.alert("Archive Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const stockMutation = useMutation({
    mutationFn: ({
      productId,
      variantId,
      availableQuantity,
    }: {
      productId: string;
      variantId: string;
      availableQuantity: number;
    }) =>
      apiFetch(`/api/v1/studio/products/${productId}/stock`, {
        method: "PATCH",
        body: { variantId, availableQuantity },
      }),
    onSuccess: () => {
      setStockTarget(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["studio"] });
    },
    onError: (err) => {
      Alert.alert("Stock Update Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const products = query.data?.products ?? [];
  const sales = query.data?.salesSummary;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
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
        <View style={styles.summaryRow}>
          <Card style={styles.summaryCard}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
              Units Sold
            </Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>
              {sales?.unitsSold ?? 0}
            </Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
              Net Earnings
            </Text>
            <Text style={[styles.summaryValue, { color: colors.primary }]}>
              {formatMoney(sales?.netEarningsCents ?? 0)}
            </Text>
          </Card>
        </View>

        <Button
          title="Add New Product"
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => router.push("/studio/products/new")}
          leftIcon={<Plus size={16} color="#FFFFFF" />}
        />

        {query.isLoading ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={130} borderRadius={Radii.lg} />
            <Skeleton height={130} borderRadius={Radii.lg} />
          </View>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={24} color={colors.primary} />}
            title="No shop products yet"
            description="Create your first art print, original piece, or merch listing for SkrachShop."
          />
        ) : (
          products.map((p) => {
            const thumb = p.media?.[0]?.thumbnailUrl || p.media?.[0]?.url;
            const totalStock = p.variants.reduce((s, v) => s + v.availableQuantity, 0);
            const primaryVariant = p.variants[0];

            return (
              <Card key={p.id} style={styles.prodCard}>
                <View style={styles.prodRow}>
                  <Image
                    source={{ uri: optimizeImageUrl(thumb, { width: 200 }) ?? undefined }}
                    style={[styles.thumb, { backgroundColor: colors.muted }]}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.rowBetween}>
                      <Text
                        numberOfLines={1}
                        style={[styles.title, { color: colors.foreground }]}
                      >
                        {p.title}
                      </Text>
                      <Badge label={p.status} variant={productStatusVariant(p.status)} />
                    </View>
                    <Text style={[styles.price, { color: colors.primary }]}>
                      {formatMoney(p.basePriceCents, p.currency)}
                    </Text>
                    <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                      {totalStock} in stock · {p.variants.length} variant(s)
                    </Text>
                  </View>
                </View>

                {p.rejectionReason ? (
                  <View style={[styles.rejectBox, { backgroundColor: colors.destructiveSoft }]}>
                    <Text style={[styles.rejectText, { color: colors.destructive }]}>
                      Feedback: {p.rejectionReason}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.actions}>
                  {(p.status === "DRAFT" || p.status === "REJECTED") ? (
                    <Button
                      title="Submit for Review"
                      size="sm"
                      variant="primary"
                      loading={submitMutation.isPending}
                      onPress={() => submitMutation.mutate(p.id)}
                      leftIcon={<Send size={13} color="#FFFFFF" />}
                      style={{ flex: 1 }}
                    />
                  ) : null}

                  {p.status === "PUBLISHED" && primaryVariant ? (
                    <Button
                      title="Update Stock"
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        setStockTarget({
                          productId: p.id,
                          variantId: primaryVariant.id,
                          title: p.title,
                          currentQty: primaryVariant.availableQuantity,
                        });
                        setStockInput(String(primaryVariant.availableQuantity));
                      }}
                      leftIcon={<Edit3 size={13} color={colors.foreground} />}
                      style={{ flex: 1 }}
                    />
                  ) : null}

                  {p.status !== "ARCHIVED" ? (
                    <Button
                      title="Archive"
                      size="sm"
                      variant="ghost"
                      onPress={() =>
                        Alert.alert("Archive Product?", `Hide "${p.title}" from SkrachShop?`, [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Archive",
                            style: "destructive",
                            onPress: () => archiveMutation.mutate(p.id),
                          },
                        ])
                      }
                      leftIcon={<Archive size={13} color={colors.mutedForeground} />}
                    />
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <BottomSheetModal
        visible={Boolean(stockTarget)}
        onClose={() => setStockTarget(null)}
        title={`Update Stock · ${stockTarget?.title ?? ""}`}
      >
        <View style={{ gap: 14 }}>
          <Input
            label="Available Quantity"
            value={stockInput}
            onChangeText={(t) => setStockInput(t.replace(/\D/g, ""))}
            keyboardType="number-pad"
            placeholder="0"
          />
          <Button
            title="Save Stock Quantity"
            variant="primary"
            fullWidth
            loading={stockMutation.isPending}
            onPress={() => {
              if (!stockTarget) return;
              const qty = Number(stockInput);
              if (!Number.isFinite(qty) || qty < 0) return;
              stockMutation.mutate({
                productId: stockTarget.productId,
                variantId: stockTarget.variantId,
                availableQuantity: qty,
              });
            }}
          />
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: 14,
    paddingBottom: 40,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    gap: 4,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  summaryValue: {
    fontSize: 19,
    fontWeight: "800",
  },
  prodCard: {
    gap: 10,
  },
  prodRow: {
    flexDirection: "row",
    gap: 12,
  },
  thumb: {
    width: 68,
    height: 68,
    borderRadius: Radii.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "700",
  },
  price: {
    fontSize: 14,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
  },
  rejectBox: {
    padding: 9,
    borderRadius: Radii.md,
  },
  rejectText: {
    fontSize: 12,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
});
