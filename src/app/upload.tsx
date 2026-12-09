import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, Film, Image as ImageIcon, Upload } from "lucide-react-native";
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
import { Badge, Button, Card, Input } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { uploadLocalFileToR2 } from "@/lib/r2-upload";
import { Radii, Spacing } from "@/theme/tokens";

const CATEGORIES = ["Painting", "Digital Art", "Sculpture", "Photography", "Tutorial", "Process"];

export default function UploadMediaScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Painting");
  const [tagsText, setTagsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [stageText, setStageText] = useState<string | null>(null);

  const pickMedia = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      Alert.alert(
        "Permission Needed",
        `Please grant ${fromCamera ? "camera" : "photo library"} access to upload artwork.`
      );
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["images", "videos"],
          quality: 0.85,
          videoMaxDuration: 120,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images", "videos"],
          quality: 0.85,
        });

    if (!result.canceled && result.assets?.[0]) {
      setAsset(result.assets[0]);
    }
  };

  const handleUpload = async () => {
    if (!asset) {
      Alert.alert("Select Media", "Choose a photo or video to upload first.");
      return;
    }
    if (!description.trim()) {
      Alert.alert("Description Required", "Tell the community about this artwork.");
      return;
    }

    setSubmitting(true);
    try {
      const isVideo =
        asset.type === "video" || Boolean(asset.mimeType?.startsWith("video/"));

      setStageText("Uploading directly to Cloudflare R2...");
      const uploaded = await uploadLocalFileToR2({
        uri: asset.uri,
        scope: isVideo ? "reel" : "artwork",
        fileName: asset.fileName ?? `skrachart-${Date.now()}.${isVideo ? "mp4" : "jpg"}`,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });

      setStageText("Submitting to Skrach Art moderation...");
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      await apiFetch("/api/v1/media/complete", {
        method: "POST",
        body: {
          mediaUrl: uploaded.publicUrl,
          type: isVideo ? "VIDEO" : "IMAGE",
          title: title.trim() || undefined,
          description: description.trim(),
          category,
          tags,
        },
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["studio"] }),
        queryClient.invalidateQueries({ queryKey: ["portfolio"] }),
      ]);

      Alert.alert(
        "Artwork Submitted!",
        "Your upload is in review and will appear in the community feed once approved.",
        [{ text: "View Portfolio", onPress: () => router.replace("/portfolio") }]
      );
    } catch (err) {
      Alert.alert(
        "Upload Failed",
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not complete upload."
      );
    } finally {
      setSubmitting(false);
      setStageText(null);
    }
  };

  const isVideo =
    asset?.type === "video" || Boolean(asset?.mimeType?.startsWith("video/"));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Media Picker Preview */}
        <Card style={{ gap: 12 }}>
          {asset ? (
            <View style={[styles.previewWrap, { backgroundColor: colors.muted }]}>
              <Image source={{ uri: asset.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={styles.typePill}>
                <Badge label={isVideo ? "VIDEO REEL" : "PHOTO ARTWORK"} variant="primary" />
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.dropZone,
                { backgroundColor: colors.inputBg, borderColor: colors.border },
              ]}
            >
              <Upload size={28} color={colors.primary} />
              <Text style={[styles.dropTitle, { color: colors.foreground }]}>
                Pick a Photo or Video Reel
              </Text>
              <Text style={[styles.dropSub, { color: colors.mutedForeground }]}>
                Images up to 10 MB · Videos up to 150 MB (direct R2 upload)
              </Text>
            </View>
          )}

          <View style={styles.pickRow}>
            <Button
              title="Gallery"
              variant="outline"
              size="sm"
              onPress={() => void pickMedia(false)}
              leftIcon={<ImageIcon size={15} color={colors.foreground} />}
              style={{ flex: 1 }}
            />
            <Button
              title="Camera"
              variant="outline"
              size="sm"
              onPress={() => void pickMedia(true)}
              leftIcon={<Camera size={15} color={colors.foreground} />}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* Metadata Form */}
        <Card style={{ gap: 14 }}>
          <Input
            label="Title (Optional)"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Sunset over Nairobi"
          />

          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Share your medium, inspiration, or process..."
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={{ minHeight: 90 }}
          />

          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.foreground }]}>Category</Text>
            <View style={styles.chips}>
              {CATEGORIES.map((cat) => {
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

          <Input
            label="Tags (Comma separated)"
            value={tagsText}
            onChangeText={setTagsText}
            placeholder="acrylic, portrait, kenya"
          />

          {stageText ? (
            <View style={[styles.stageBanner, { backgroundColor: colors.secondarySoft }]}>
              <Film size={15} color={colors.secondary} />
              <Text style={[styles.stageText, { color: colors.secondary }]}>{stageText}</Text>
            </View>
          ) : null}

          <Button
            title="Publish for Review"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            onPress={handleUpload}
            leftIcon={<Upload size={16} color="#FFFFFF" />}
          />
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
  previewWrap: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: Radii.lg,
    overflow: "hidden",
    position: "relative",
  },
  typePill: {
    position: "absolute",
    top: 10,
    left: 10,
  },
  dropZone: {
    height: 164,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 20,
  },
  dropTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  dropSub: {
    fontSize: 12,
    textAlign: "center",
  },
  pickRow: {
    flexDirection: "row",
    gap: 10,
  },
  label: {
    fontSize: 13,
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
  stageBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: Radii.md,
  },
  stageText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
