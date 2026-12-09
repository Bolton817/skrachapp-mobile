import { useQuery } from "@tanstack/react-query";
import { Crown, ShieldCheck } from "lucide-react-native";
import React from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge, Card, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch } from "@/lib/api-client";
import { formatShortDate } from "@/lib/media-url";
import { Spacing } from "@/theme/tokens";

interface SubscriptionMeResponse {
  subscription: {
    id: string;
    status: string;
    currentPeriodEnd: string;
    tier?: {
      name: string;
      description?: string | null;
      features?: string[];
    } | null;
  } | null;
  blocksAds: boolean;
}

/**
 * Store-compliant Membership Status screen synced with GET /api/v1/subscriptions/me.
 * Displays active web/account entitlements cleanly without non-IAP external checkout links.
 */
export default function MembershipScreen() {
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ["subscriptions", "me"],
    queryFn: () => apiFetch<SubscriptionMeResponse>("/api/v1/subscriptions/me"),
  });

  const sub = query.data?.subscription;
  const isActive = sub?.status === "ACTIVE";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => {
            void query.refetch();
          }}
          tintColor={colors.primary}
        />
      }
    >
      {query.isLoading ? (
        <Skeleton height={180} borderRadius={16} />
      ) : (
        <Card style={styles.card}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
            {isActive ? (
              <Crown size={28} color={colors.gold} />
            ) : (
              <ShieldCheck size={28} color={colors.primary} />
            )}
          </View>

          <Badge
            label={isActive ? sub?.tier?.name || "ACTIVE PREMIUM" : "STANDARD MEMBER"}
            variant={isActive ? "gold" : "outline"}
          />

          <Text style={[styles.title, { color: colors.foreground }]}>
            {isActive ? "Your Premium Membership is Active" : "Standard Skrach Art Account"}
          </Text>

          <Text style={[styles.desc, { color: colors.mutedForeground }]}>
            {isActive
              ? `Enjoy an ad-free Skrach Art experience across mobile and web. Current period ends ${formatShortDate(sub?.currentPeriodEnd).full}.`
              : "Your membership status syncs automatically with your Skrach Art account across devices."}
          </Text>

          {sub?.tier?.features?.length ? (
            <View style={styles.features}>
              {sub.tier.features.map((feat) => (
                <Text key={feat} style={[styles.featureItem, { color: colors.foreground }]}>
                  • {feat}
                </Text>
              ))}
            </View>
          ) : null}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
  },
  card: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 24,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
  },
  desc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
  features: {
    alignSelf: "stretch",
    marginTop: 8,
    gap: 6,
  },
  featureItem: {
    fontSize: 13.5,
    fontWeight: "600",
  },
});
