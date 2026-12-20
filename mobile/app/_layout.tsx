import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { useFonts } from "expo-font";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Image, StyleSheet, View } from "react-native";
import { Panels } from "../src/features/Panels";
import { Gate } from "../src/features/Gate";
import { useAccess } from "../src/ui/access";
import { Brand } from "../src/ui/components";
import { Navigation } from "../src/ui/Navigation";
import { DemoSession, useDemo } from "../src/ui/session";
import { color, ui } from "../src/ui/theme";

export default function RootLayout() {
  const [ready, error] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Manrope_800ExtraBold,
  });
  if (!ready && !error)
    return (
      <View style={styles.splash}>
        <Image source={require("../assets/wallet.png")} style={styles.wallet} />
        <Brand />
      </View>
    );

  return (
    <DemoSession>
      <StatusBar style="dark" />
      <Gate>
        <MainTabs />
        <Panels />
      </Gate>
    </DemoSession>
  );
}

function MainTabs() {
  const { panel } = useDemo();
  const { totals } = useAccess();
  return (
    <View style={ui.grow} importantForAccessibility={panel ? "no-hide-descendants" : "auto"}>
      <Tabs
        backBehavior="history"
        tabBar={(props) => <Navigation {...props} />}
        screenOptions={{ headerShown: false, animation: "none" }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Protected guard={!!totals}>
          <Tabs.Screen name="activity" />
          <Tabs.Screen name="wallet" />
          <Tabs.Screen name="insights" />
        </Tabs.Protected>
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { ...ui.center, flex: 1, backgroundColor: color.ivory },
  wallet: { width: 116, height: 116 },
});
