import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { ImagePlus, Trash2 } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button, Card, Input } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { uploadLocalFileToR2 } from "@/lib/r2-upload";
import { Radii, Spacing } from "@/theme/tokens";

const SHOP_CATEGORIES = ["Prints", "Original Art", "Apparel", "Sculpture", "Accessories"];

export default function NewStudioProductScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [title, setTitle] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Prints");
  const [priceKes, setPriceKes] = useState("");
  const [stockQty, setStockQty] = useState("5");
  const [saving, setSaving] = useState(false);

  const pickImages = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Needed", "Enable photo library access to add product photos.");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, 4 - images.length),
      quality: 0.85,
    });

    if (!picked.canceled && picked.assets?.length) {
      setImages((prev) => [...prev, ...picked.assets].slice(0, 4));
    }
  };

  const handleSave = async (submitForReview: boolean) => {
    const priceNum = Number(priceKes);
    const qtyNum = Number(stockQty);

    if (!title.trim() || !description.trim()) {
      Alert.alert("Missing Details", "Product title and description are required.");
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      Alert.alert("Invalid Price", "Enter a valid price in KES.");
      return;
    }
    if (images.length === 0) {
      Alert.alert("Add Product Photo", "Please add at least one photo of your product.");
      return;
    }

    setSaving(true);
    try {
      const uploadedMedia = [];
      for (let i = 0; i < images.length; i += 1) {
        const asset = images[i];
        const up = await uploadLocalFileToR2({
          uri: asset.uri,
          scope: "shop",
          fileName: asset.fileName ?? `product-${Date.now()}-${i}.jpg`,
          mimeType: asset.mimeType,
          fileSize: asset.fileSize,
        });
        uploadedMedia.push({
          type: "IMAGE",
          publicId: up.key,
          url: up.publicUrl,
          thumbnailUrl: up.publicUrl,
          mimeType: up.contentType,
          bytes: up.size,
          sortOrder: i,
          isPrimary: i === 0,
        });
      }

      const created = await apiFetch<{ product: { id: string } }>("/api/v1/studio/products", {
        method: "POST",
        body: {
          title: title.trim(),
          shortDescription: shortDescription.trim() || undefined,
          description: description.trim(),
          category,
          basePriceCents: Math.round(priceNum * 100),
          currency: "KES",
          defaultQuantity: Number.isFinite(qtyNum) && qtyNum >= 0 ? Math.trunc(qtyNum) : 1,
          media: uploadedMedia,
        },
      });

      if (submitForReview && created.product?.id) {
        await apiFetch(`/api/v1/studio/products/${created.product.id}/submit`, {
          method: "POST",
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ["studio"] });

      Alert.alert(
        submitForReview ? "Submitted for Approval" : "Draft Saved",
        submitForReview
          ? "Your product has been submitted to SkrachShop moderation."
          : "Your product draft has been saved to Studio.",
        [{ text: "Done", onPress: () => router.back() }]
      );
    } catch (err) {
      Alert.alert(
        "Product Creation Failed",
        err instanceof ApiError ? err.message : "Could not create product."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={{ gap: 12 }}>
          <Text style={[styles.label, { color: colors.foreground }]}>
            Product Photos ({images.length}/4)
          </Text>
          <View style={styles.imageGrid}>
            {images.map((img, idx) => (
              <View key={`${img.uri}-${idx}`} style={styles.thumbBox}>
                <Image source={{ uri: img.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <Pressable
                  onPress={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  style={styles.removeBadge}
                >
                  <Trash2 size={12} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
            {images.length < 4 ? (
              <Pressable
                onPress={() => void pickImages()}
                style={[
                  styles.addPhotoBox,
                  { backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
              >
                <ImagePlus size={22} color={colors.primary} />
                <Text style={[styles.addPhotoText, { color: colors.mutedForeground }]}>
                  Add Photo
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Card>

        <Card style={{ gap: 14 }}>
          <Input
            label="Product Title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Hand-Painted Canvas — Savanna Dusk"
          />

          <Input
            label="Short Tagline (Optional)"
            value={shortDescription}
            onChangeText={setShortDescription}
            placeholder="Signed limited-edition archival print"
          />

          <Input
            label="Full Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Dimensions, materials, framing options, and care instructions..."
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={{ minHeight: 92 }}
          />

          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.foreground }]}>Category</Text>
            <View style={styles.chips}>
              {SHOP_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.muted,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primary : colors.foreground },
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Input
                label="Price (KES)"
                value={priceKes}
                onChangeText={(t) => setPriceKes(t.replace(/[^\d.]/g, ""))}
                keyboardType="decimal-pad"
                placeholder="2500"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Initial Stock"
                value={stockQty}
                onChangeText={(t) => setStockQty(t.replace(/\D/g, ""))}
                keyboardType="number-pad"
                placeholder="5"
              />
            </View>
          </View>

          <View style={styles.actions}>
            <Button
              title="Save Draft"
              variant="outline"
              size="lg"
              disabled={saving}
              onPress={() => void handleSave(false)}
              style={{ flex: 1 }}
            />
            <Button
              title="Submit Listing"
              variant="primary"
              size="lg"
              loading={saving}
              onPress={() => void handleSave(true)}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  thumbBox: {
    width: 78,
    height: 78,
    borderRadius: Radii.md,
    overflow: "hidden",
    position: "relative",
  },
  removeBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  addPhotoBox: {
    width: 78,
    height: 78,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addPhotoText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
});
