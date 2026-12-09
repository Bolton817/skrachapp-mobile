import { Bell } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { EmptyState } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function NotificationsScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <EmptyState
        icon={<Bell size={22} color={colors.primary} />}
        title="Notifications"
        description="Real-time alerts, mark-as-read actions, and Expo Push notification deep linking connect in Stages 3 & 8."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
  },
});
