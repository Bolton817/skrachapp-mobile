import { Search } from "lucide-react-native";
import React, { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { EmptyState, Input } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function SearchScreen() {
  const { colors } = useAppTheme();
  const [query, setQuery] = useState("");

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Search artists, products, events, workshops..."
        autoFocus
        leftSlot={<Search size={18} color={colors.mutedForeground} />}
      />

      <EmptyState
        icon={<Search size={22} color={colors.primary} />}
        title={query.trim().length >= 2 ? `Searching for "${query.trim()}"` : "Global Search"}
        description="Live unified search connected to GET /api/v1/search arrives in Stage 4."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
});
