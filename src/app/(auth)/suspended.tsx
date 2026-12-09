import { useRouter } from "expo-router";
import { ShieldAlert } from "lucide-react-native";
import React, { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";

export default function SuspendedScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { user, signOut } = useAppSession();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/(auth)/login");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AuthShell
      title="Account Suspended"
      subtitle="Your Skrach Art account is currently suspended."
    >
      <View style={[styles.iconBox, { backgroundColor: colors.destructiveSoft }]}>
        <ShieldAlert size={30} color={colors.destructive} />
      </View>

      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Access to {user?.email || "this account"} has been paused by Skrach Art
        moderation. If you believe this was in error, please reach out to our team.
      </Text>

      <Button
        title="Contact Support"
        variant="outline"
        fullWidth
        onPress={() => Linking.openURL("mailto:4skrach@gmail.com?subject=Account%20Review")}
      />

      <Button
        title="Sign Out"
        variant="destructive"
        fullWidth
        loading={signingOut}
        onPress={handleSignOut}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
});
