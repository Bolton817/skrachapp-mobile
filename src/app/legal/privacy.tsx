import React from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { Card } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function PrivacyPolicyScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.card}>
        <Text style={[styles.heading, { color: colors.foreground }]}>
          Skrach Art Privacy Policy
        </Text>
        <Text style={[styles.paragraph, { color: colors.mutedForeground }]}>
          Skrach Art collects only the information needed to operate your account across
          our web and mobile apps: your name, email address, profile details, uploaded
          artworks, shop orders, and optional push notification tokens.
        </Text>
        <Text style={[styles.subHeading, { color: colors.foreground }]}>
          Shared Account & Data Sync
        </Text>
        <Text style={[styles.paragraph, { color: colors.mutedForeground }]}>
          Signing in on mobile connects to the same encrypted Skrach Art backend as
          app.skrachart.co.ke so your profile, likes, saves, cart, orders, and creator
          portfolio stay synchronized.
        </Text>
        <Text style={[styles.subHeading, { color: colors.foreground }]}>
          Your Data & Account Deletion
        </Text>
        <Text style={[styles.paragraph, { color: colors.mutedForeground }]}>
          You can update your profile anytime or permanently delete your account directly
          inside Settings &gt; Delete Account. Deleting your account immediately revokes
          all active mobile and web sessions and removes personal profile data.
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
