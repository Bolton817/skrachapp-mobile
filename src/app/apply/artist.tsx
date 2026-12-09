import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { Camera, CheckCircle2, Clock, Sparkles } from "lucide-react-native";
import React, { useEffect, useState } from "react";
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
import { Avatar, Badge, Button, Card, Input, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { uploadLocalFileToR2 } from "@/lib/r2-upload";
import { Radii, Spacing } from "@/theme/tokens";

const INTEREST_OPTIONS = [
  "Painting",
  "Digital Art",
  "Photography",
  "Sculpture",
  "Illustration",
  "Street Art",
  "Mixed Media",
];

const GENDERS = ["Female", "Male", "Non-Binary", "Prefer not to say"];

interface ApplyStatusResponse {
  isArtist: boolean;
  application: {
    id: string;
    status: "PENDING" | "APPROVED" | "DECLINED";
    nickname: string;
    createdAt: string;
  } | null;
}

export default function ApplyArtistScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { user } = useAppSession();

  const [avatarUri, setAvatarUri] = useState<string | null>(user?.image ?? null);
  const [avatarAsset, setAvatarAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [fullName, setFullName] = useState(user?.name || "");
  const [nickname, setNickname] = useState("");
  const [nickStatus, setNickStatus] = useState<{ available: boolean; message: string } | null>(
    null
  );
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("Prefer not to say");
  const [country, setCountry] = useState("Kenya");
  const [county, setCounty] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState<string[]>(["Painting"]);
  const [hobbies, setHobbies] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["artists", "apply-status"],
    queryFn: () => apiFetch<ApplyStatusResponse>("/api/v1/artists/apply/status"),
  });

  useEffect(() => {
    const clean = nickname.trim();
    if (clean.length < 3) {
      setNickStatus(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ available: boolean; message: string }>(
          `/api/v1/artists/check-nickname?nickname=${encodeURIComponent(clean)}`
        );
        setNickStatus(res);
      } catch (err) {
        if (err instanceof ApiError) {
          setNickStatus({ available: false, message: err.message });
        }
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [nickname]);

  const wordCount = bio.trim().split(/\s+/).filter(Boolean).length;

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!res.canceled && res.assets?.[0]) {
      setAvatarAsset(res.assets[0]);
      setAvatarUri(res.assets[0].uri);
    }
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSubmit = async () => {
    if (!avatarUri) {
      Alert.alert("Photo Required", "Please select a profile photo.");
      return;
    }
    if (fullName.trim().split(/\s+/).length < 2) {
      Alert.alert("Full Name", "Please enter at least your First and Last name.");
      return;
    }
    if (!nickStatus?.available) {
      Alert.alert("Artist Moniker", nickStatus?.message || "Choose an available moniker (3+ chars).");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
      Alert.alert("Date of Birth", "Enter your date of birth in YYYY-MM-DD format.");
      return;
    }
    if (!country.trim() || !county.trim()) {
      Alert.alert("Location Required", "Please enter both Country and County/Region.");
      return;
    }
    if (wordCount < 20 || wordCount > 150) {
      Alert.alert("Artist Bio", `Bio must be between 20 and 150 words (currently ${wordCount}).`);
      return;
    }
    if (!hobbies.trim()) {
      Alert.alert("Hobbies", "Please share your creative hobbies/pastimes.");
      return;
    }

    setSubmitting(true);
    try {
      let profilePictureUrl = avatarUri;
      if (avatarAsset) {
        const up = await uploadLocalFileToR2({
          uri: avatarAsset.uri,
          scope: "artist-application",
          fileName: avatarAsset.fileName ?? `artist-kyc-${Date.now()}.jpg`,
          mimeType: avatarAsset.mimeType,
          fileSize: avatarAsset.fileSize,
        });
        profilePictureUrl = up.publicUrl;
      }

      await apiFetch("/api/v1/artists/apply", {
        method: "POST",
        body: {
          profilePicture: profilePictureUrl,
          fullName: fullName.trim(),
          nickname: nickname.trim().toLowerCase(),
          dob: dob.trim(),
          gender,
          country: country.trim(),
          county: county.trim(),
          city: city.trim() || undefined,
          bio: bio.trim(),
          interests,
          hobbies: hobbies.trim(),
        },
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ["artists", "apply-status"] });
      Alert.alert(
        "Application Submitted!",
        "Our operations team will review your artist profile shortly."
      );
    } catch (err) {
      Alert.alert(
        "Submission Failed",
        err instanceof ApiError ? err.message : "Could not submit application."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (statusQuery.isLoading) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Skeleton height={180} borderRadius={Radii.xl} />
      </View>
    );
  }

  if (statusQuery.data?.isArtist) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Card style={styles.statusCard}>
          <CheckCircle2 size={40} color={colors.success} />
          <Text style={[styles.statusTitle, { color: colors.foreground }]}>
            You&apos;re an Approved Skrach Art Artist!
          </Text>
          <Text style={[styles.statusDesc, { color: colors.mutedForeground }]}>
            Access Creator Studio from the center tab to upload artworks, sell in
            SkrachShop, and manage your Artist Wallet.
          </Text>
        </Card>
      </View>
    );
  }

  if (statusQuery.data?.application?.status === "PENDING") {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Card style={styles.statusCard}>
          <Clock size={38} color={colors.warning} />
          <Badge label="UNDER REVIEW" variant="warning" />
          <Text style={[styles.statusTitle, { color: colors.foreground }]}>
            Application Received (@{statusQuery.data.application.nickname})
          </Text>
          <Text style={[styles.statusDesc, { color: colors.mutedForeground }]}>
            Our operations team is reviewing your artist application. You&apos;ll receive a
            notification as soon as a decision is made.
          </Text>
        </Card>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={{ gap: 14 }}>
          <View style={styles.avatarSection}>
            <Avatar uri={avatarUri} name={fullName || "Artist"} size={76} ringColor={colors.primary} />
            <Button
              title={avatarUri ? "Change Photo" : "Upload Photo"}
              variant="outline"
              size="sm"
              onPress={() => void pickAvatar()}
              leftIcon={<Camera size={14} color={colors.foreground} />}
            />
          </View>

          <Input
            label="Full Legal Name"
            value={fullName}
            onChangeText={setFullName}
            placeholder="First and Last name"
          />

          <Input
            label="Artist Moniker (@handle)"
            value={nickname}
            onChangeText={setNickname}
            placeholder="e.g. brushmaster_ke"
            autoCapitalize="none"
            helperText={nickStatus?.available ? nickStatus.message : undefined}
            error={nickStatus && !nickStatus.available ? nickStatus.message : null}
          />

          <Input
            label="Date of Birth (YYYY-MM-DD)"
            value={dob}
            onChangeText={setDob}
            placeholder="1998-05-14"
          />

          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.foreground }]}>Gender</Text>
            <View style={styles.chips}>
              {GENDERS.map((g) => {
                const active = gender === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => setGender(g)}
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
                      {g}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Input label="Country" value={country} onChangeText={setCountry} placeholder="Kenya" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="County / Region" value={county} onChangeText={setCounty} placeholder="Nairobi" />
            </View>
          </View>

          <Input label="City / Town (Optional)" value={city} onChangeText={setCity} placeholder="Nairobi" />

          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.foreground }]}>Art Interests</Text>
            <View style={styles.chips}>
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => toggleInterest(item)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.secondarySoft : colors.muted,
                        borderColor: active ? colors.secondary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.secondary : colors.foreground },
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Input
            label={`Artist Bio (${wordCount}/20-150 words)`}
            value={bio}
            onChangeText={setBio}
            placeholder="Describe your creative background, style, exhibitions, and vision (minimum 20 words)..."
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            style={{ minHeight: 112 }}
          />

          <Input
            label="Creative Hobbies & Pastimes"
            value={hobbies}
            onChangeText={setHobbies}
            placeholder="Sketching, urban photography, ceramics..."
          />

          <Button
            title="Submit Artist Application"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            onPress={handleSubmit}
            leftIcon={<Sparkles size={16} color="#FFFFFF" />}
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
    paddingBottom: 42,
  },
  statusCard: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 28,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  statusDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
  avatarSection: {
    alignItems: "center",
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
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
});
