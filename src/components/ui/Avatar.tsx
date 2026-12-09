import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useAppTheme } from "@/context/theme-context";

export interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  ringColor?: string;
  style?: StyleProp<ViewStyle>;
}

function getInitials(name?: string | null): string {
  const clean = (name || "").trim();
  if (!clean) return "SA";
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function Avatar({ uri, name, size = 36, ringColor, style }: AvatarProps) {
  const { colors } = useAppTheme();
  const radius = size / 2;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors.primarySoft,
          borderColor: ringColor ?? colors.border,
          borderWidth: ringColor ? 2 : 1,
        },
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: radius }}
          contentFit="cover"
          transition={180}
        />
      ) : (
        <Text
          style={[
            styles.initials,
            { color: colors.primary, fontSize: Math.max(11, Math.round(size * 0.36)) },
          ]}
        >
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initials: {
    fontWeight: "700",
  },
});
