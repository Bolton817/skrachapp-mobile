import { PlaySquare } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandColors } from "@/theme/tokens";

const MEDIA_TABS = ["Top", "Artists", "Reels", "Live", "Photos"] as const;

export default function MediaTabScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<(typeof MEDIA_TABS)[number]>("Reels");

  return (
    <View style={styles.root}>
      {/* Floating Media Top Tabs mirroring webapp/src/app/app/media/layout.tsx */}
      <View style={[styles.topTabs, { paddingTop: insets.top + 10 }]}>
        {MEDIA_TABS.map((tab) => {
          const isActive = tab === activeTab;
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={styles.tabItem}
            >
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {tab}
              </Text>
              {isActive ? <View style={styles.underline} /> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.center}>
        <View style={styles.iconCircle}>
          <PlaySquare size={28} color={BrandColors.burntOrange} />
        </View>
        <Text style={styles.title}>{activeTab} Feed</Text>
        <Text style={styles.subtitle}>
          Full-screen edge-to-edge Reels, Photos, Artists directory, and engagement
          controls will be wired in Stage 5.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },
  topTabs: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  tabItem: {
    alignItems: "center",
    gap: 4,
  },
  tabLabel: {
    color: "rgba(255, 255, 255, 0.62)",
    fontSize: 14,
    fontWeight: "600",
  },
  tabLabelActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  underline: {
    height: 2,
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 2,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 80,
    gap: 10,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(224, 90, 54, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  subtitle: {
    color: "rgba(255, 255, 255, 0.68)",
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
});
