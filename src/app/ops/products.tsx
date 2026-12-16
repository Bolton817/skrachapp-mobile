import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Check, PackageCheck, Trash2, X } from "lucide-react-native";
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
import { optimizeImageUrl } from "@/lib/media-url";
import { formatMoney } from "@/lib/money";
import { Radii, Spacing } from "@/theme/tokens";

type ProductStatusFilter = "PENDING" | "PUBLISHED" | "REJECTED" | "ALL";

interface AdminProductDTO {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  basePriceCents: number;
  currency: string;
  stockQuantity?: number;
  category?: string | null;
  rejectionReason?: string | null;
  media?: Array<{ url: string }>;
  seller?: { name?: string; email?: string } | null;
}

interface AdminProductsResponse {
  products: AdminProductDTO[];
  counts?: Record<string, number>;
}

function ProductsReviewBody() {
  const params = useLocalSearchParams<{ status?: string }>();
  const initialStatus =
    params.status === "PUBLISHED" || params.status === "REJECTED" || params.status === "ALL"
      ? params.status
      : "PENDING";

  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [status, setStatus] = useState<ProductStatusFilter>(initialStatus);
  const [rejectTarget, setRejectTarget] = useState<AdminProductDTO | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const query = useQuery({
    queryKey: ["ops", "products", status],
    queryFn: () =>
      apiFetch<AdminProductsResponse>(`/api/v1/admin/products?status=${status}`),
  });

  const actionMutation = useMutation({
    mutationFn: (req: {
      path: string;
      method: "POST" | "DELETE";
      body?: unknown;
    }) => apiFetch(req.path, { method: req.method, body: req.body }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRejectTarget(null);
      setRejectReason("");
      void queryClient.invalidateQueries({ queryKey: ["ops", "products"] });
    },
    onError: (err) => {
      Alert.alert(
        "Action Failed",
        err instanceof ApiError ? err.message : "Could not complete product action."
      );
    },
  });

  const products = query.data?.products ?? [];
  const counts = query.data?.counts ?? {};

  const confirmDelete = (product: AdminProductDTO) => {
    Alert.alert("Delete Product", `Permanently delete "${product.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          actionMutation.mutate({
            path: `/api/v1/admin/products/${product.id}`,
            method: "DELETE",
          }),
      },
    ]);
  };

  const tabs: ProductStatusFilter[] = ["PENDING", "PUBLISHED", "REJECTED", "ALL"];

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
        <Text style={[styles.heading, { color: colors.foreground }]}>Shop Product Reviews</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Inspect artist listings, verify pricing and galleries, and publish to SkrachShop.
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => {
          const active = status === t;
          const count = counts[t];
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
                {typeof count === "number" ? ` (${count})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={140} borderRadius={Radii.xl} />
          <Skeleton height={140} borderRadius={Radii.xl} />
        </View>
      ) : products.length === 0 ? (
        <EmptyState
          icon={<PackageCheck size={24} color={colors.primary} />}
          title={`No ${status.toLowerCase()} products`}
          description="Artist submissions matching this filter will appear here."
        />
      ) : (
        products.map((product) => (
          <Card key={product.id} style={styles.card}>
            <View style={styles.row}>
              <Image
                source={{
                  uri: optimizeImageUrl(product.media?.[0]?.url, { width: 220 }) ?? undefined,
                }}
                style={[styles.thumb, { backgroundColor: colors.muted }]}
                contentFit="cover"
              />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                    {product.title}
                  </Text>
                  <Badge
                    label={product.status}
                    variant={
                      product.status === "PUBLISHED" || product.status === "APPROVED"
                        ? "success"
                        : product.status === "REJECTED"
                          ? "destructive"
                          : "warning"
                    }
                  />
                </View>
                <Text style={[styles.price, { color: colors.primary }]}>
                  {formatMoney(product.basePriceCents, product.currency)}
                  {typeof product.stockQuantity === "number"
                    ? ` · Stock: ${product.stockQuantity}`
                    : ""}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  Seller: {product.seller?.name || "Artist"}
                  {product.category ? ` · ${product.category}` : ""}
                </Text>
                {product.description ? (
                  <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={2}>
                    {product.description}
                  </Text>
                ) : null}
                {product.rejectionReason ? (
                  <Text style={[styles.rejectNote, { color: colors.destructive }]}>
                    Reason: {product.rejectionReason}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.actions}>
              {product.status !== "PUBLISHED" ? (
                <Button
                  title="Approve & Publish"
                  variant="secondary"
                  size="sm"
                  loading={actionMutation.isPending}
                  onPress={() =>
                    actionMutation.mutate({
                      path: `/api/v1/admin/products/${product.id}/approve`,
                      method: "POST",
                    })
                  }
                  leftIcon={<Check size={14} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
              ) : null}

              {product.status !== "REJECTED" ? (
                <Button
                  title="Reject"
                  variant="outline"
                  size="sm"
                  disabled={actionMutation.isPending}
                  onPress={() => {
                    setRejectTarget(product);
                    setRejectReason("");
                  }}
                  leftIcon={<X size={14} color={colors.destructive} />}
                  style={{ flex: 1 }}
                />
              ) : null}

              <Pressable
                onPress={() => confirmDelete(product)}
                style={[
                  styles.deleteBtn,
                  { backgroundColor: colors.destructiveSoft, borderColor: colors.border },
                ]}
                accessibilityLabel="Delete product"
              >
                <Trash2 size={15} color={colors.destructive} />
              </Pressable>
            </View>
          </Card>
        ))
      )}

      {/* Reject Reason Modal */}
      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Reject Product Submission
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>
              Provide clear feedback for {rejectTarget?.seller?.name || "the artist"} on why{" "}
              &ldquo;{rejectTarget?.title}&rdquo; needs revisions.
            </Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="e.g., Please upload sharper gallery images and clarify dimensions."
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
                title="Confirm Reject"
                variant="destructive"
                size="sm"
                loading={actionMutation.isPending}
                onPress={() => {
                  if (!rejectTarget) return;
                  actionMutation.mutate({
                    path: `/api/v1/admin/products/${rejectTarget.id}/reject`,
                    method: "POST",
                    body: {
                      reason:
                        rejectReason.trim() ||
                        "Needs revisions to meet SkrachShop guidelines.",
                    },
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

export default function OpsProductsScreen() {
  return (
    <OperationsPinGuard>
      <ProductsReviewBody />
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
  price: {
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    fontSize: 12,
    lineHeight: 17,
  },
  rejectNote: {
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
