import { ShoppingBag } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { EmptyState } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { Spacing } from "@/theme/tokens";

export default function ShopTabScreen() {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <EmptyState
        icon={<ShoppingBag size={24} color={colors.primary} />}
        title="SkrachShop"
        description="Storefront catalog, swipeable product media, persistent cart, M-Pesa Daraja STK Push & Card checkout, and orders arrive in Stage 6."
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
