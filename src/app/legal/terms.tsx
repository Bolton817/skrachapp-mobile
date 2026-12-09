import React from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { Card } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function TermsScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.card}>
        <Text style={[styles.heading, { color: colors.foreground }]}>
          Skrach Art Terms of Service
        </Text>
        <Text style={[styles.paragraph, { color: colors.mutedForeground }]}>
          By using the Skrach Art web or mobile platform, you agree to respect community
          guidelines, share only original or properly licensed artworks, and provide
          accurate information when ordering physical items through SkrachShop.
        </Text>
        <Text style={[styles.subHeading, { color: colors.foreground }]}>
          Creator Content & Moderation
        </Text>
        <Text style={[styles.paragraph, { color: colors.mutedForeground }]}>
          Artists and Students retain ownership of their creative works while granting
          Skrach Art a non-exclusive license to display uploaded reels, artworks, and
          approved shop listings across our platform.
        </Text>
        <Text style={[styles.subHeading, { color: colors.foreground }]}>
          Orders & Payments
        </Text>
        <Text style={[styles.paragraph, { color: colors.mutedForeground }]}>
          Physical art and merchandise purchases are processed securely via M-Pesa Daraja
          or supported card providers and tracked directly in your Skrach Art Orders tab.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
  },
  card: {
    gap: 10,
  },
  heading: {
    fontSize: 20,
    fontWeight: "800",
  },
  subHeading: {
    fontSize: 15,
    fontWeight: "700",
    marginTop: 6,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 21,
  },
});
