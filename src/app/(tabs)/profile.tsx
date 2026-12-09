import { useRouter } from "expo-router";
import { Settings, User } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function ProfileTabScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { user, role, isAuthenticated } = useAppSession();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.profileCard}>
        <Avatar
          uri={user?.image}
          name={user?.name ?? "Skrach Art Member"}
          size={68}
          ringColor={colors.primary}
        />
        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.foreground }]}>
            {user?.name ?? "Guest Session"}
          </Text>
          <Text style={[styles.email, { color: colors.mutedForeground }]}>
            {user?.email ?? "Sign in wired in Stage 3 (Email OTP, Google, Apple)"}
          </Text>
          <View style={styles.badges}>
            <Badge label={role} variant="primary" />
            <Badge
              label={isAuthenticated ? "SYNCED" : "PREVIEW"}
              variant={isAuthenticated ? "success" : "outline"}
            />
          </View>
        </View>
      </Card>

      <Card style={styles.actionsCard}>
        <View style={styles.row}>
          <User size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Account & Engagement History
          </Text>
        </View>
        <Text style={[styles.desc, { color: colors.mutedForeground }]}>
          Profile editing, R2 avatar/cover uploads, and your web-synced Liked, Saved,
          and Shared history will connect in Stages 3 & 5.
        </Text>
        <Button
          title="Open Settings"
          variant="outline"
          size="sm"
          onPress={() => router.push("/settings")}
          leftIcon={<Settings size={15} color={colors.foreground} />}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
    gap: Spacing.lg,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 18,
    fontWeight: "800",
  },
  email: {
    fontSize: 13,
  },
  badges: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  actionsCard: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
  },
});
