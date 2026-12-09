import { Monitor, Moon, Sun } from "lucide-react-native";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { APP_CONFIG } from "@/lib/config";
import { Radii, Spacing, type ThemeMode } from "@/theme/tokens";

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export default function SettingsScreen() {
  const { colors, mode, setMode } = useAppTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Appearance
        </Text>
        <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>
          Choose between Soft Cream light mode, Pitch Dark mode, or match your device.
        </Text>
        <View style={styles.optionRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = mode === opt.value;
            const Icon = opt.icon;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setMode(opt.value)}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Icon size={16} color={active ? colors.primary : colors.foreground} />
                <Text
                  style={[
                    styles.optionLabel,
                    { color: active ? colors.primary : colors.foreground },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          App Information
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Version: {APP_CONFIG.appVersion}
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Backend: {APP_CONFIG.apiBaseUrl}
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Deep-Link Scheme: {APP_CONFIG.scheme}://
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: "row",
    gap: 8,
  },
  optionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  optionLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    fontSize: 13,
    marginTop: 4,
  },
});
