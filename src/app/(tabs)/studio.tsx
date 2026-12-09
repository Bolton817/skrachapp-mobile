import { Palette } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { EmptyState } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function StudioTabScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <EmptyState
        icon={<Palette size={24} color={colors.primary} />}
        title="Creator Studio"
        description="Direct R2 camera/gallery uploads, Portfolio moderation tracker, SkrachShop Product Wizard, and Artist Wallet arrive in Stage 7."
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
