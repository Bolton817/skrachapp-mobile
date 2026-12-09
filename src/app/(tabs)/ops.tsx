import { ShieldCheck } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { EmptyState } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function OpsTabScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <EmptyState
        icon={<ShieldCheck size={24} color={colors.primary} />}
        title="Operations Hub"
        description="4-digit Operations PIN guard, staff Tasks board, Management Chat, and mobile quick-moderation queues arrive in Stage 8."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
  },
});
