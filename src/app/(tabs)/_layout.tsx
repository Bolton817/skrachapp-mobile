import { Tabs } from "expo-router";
import React from "react";
import { FloatingBottomNav } from "@/components/layout/FloatingBottomNav";
import { TopNav } from "@/components/layout/TopNav";
import { useAppTheme } from "@/context/theme-context";

export default function TabsLayout() {
  const { colors } = useAppTheme();

  return (
    <Tabs
      tabBar={(props) => <FloatingBottomNav {...props} />}
      screenOptions={{
        sceneStyle: { backgroundColor: colors.background },
        header: () => <TopNav />,
        headerShown: true,
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen
        name="media"
        options={{
          title: "Media",
          headerShown: false,
          sceneStyle: { backgroundColor: "#000000" },
        }}
      />
      <Tabs.Screen name="studio" options={{ title: "Studio" }} />
      <Tabs.Screen name="ops" options={{ title: "Ops" }} />
      <Tabs.Screen name="shop" options={{ title: "Shop" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
