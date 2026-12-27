import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import type { LocalAccess, Opening, Profile } from "../data/access";
import { Button } from "../ui/components";
import { Icon } from "../ui/Art";
import { formatMoney } from "../ui/copy";
import { Keypad } from "../ui/Keypad";
import { useDemo } from "../ui/session";
import { color, font, space, ui, shadow } from "../ui/theme";
import { Horizon } from "./Horizon";
import { PinPad } from "./Pin";

type Props = {
  device: LocalAccess;
  ready: (profile: Profile, created: boolean, google?: boolean) => void;
  switching: boolean;
  existing: Profile[];
  fail: () => void;
};
export function Welcome({ device, ready, switching, existing, fail }: Props) {
  const { language, setLanguage, t } = useDemo();
  const { width, height, fontScale } = useWindowDimensions();
  const setup = device.googleSetup;
  const status = useSyncExternalStore(setup.subscribe, setup.snapshot);
  const [local, setChoice] = useState<Profile>();
  const google = status === "ready";
  const choice = google ? "fresh" : local;
  const [opening, setOpening] = useState<Opening>();
  const [name, setName] = useState("");
  const [digits, setDigits] = useState("");
  const [proof, setProof] = useState<ReturnType<LocalAccess["challenge"]>>();
  const [mismatch, setMismatch] = useState(false);
  const guided = choice === "guided" && !opening;
  const [showSaved, setShowSaved] = useState(switching);
  function back() {
    if (status === "busy" || google) {
      setup.cancel();
      return true;
    }
    if (!choice) return false;
    setProof(undefined);
    setMismatch(false);
    setOpening(undefined);
    setName("");
    setDigits("");
    setChoice(undefined);
    return true;
  }
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", back);
    return () => handler.remove();
  });
  function choose(profile: Profile, login = false) {
    try {
      if (status === "busy") return;
      setProof(undefined);
      setMismatch(false);
      if (login && device.provider && !existing.includes("fresh")) {
        void setup.start(device.provider);
        return;
      }
      setup.cancel();
      if (device.select(profile)) ready(profile, false, login);
      else setChoice(profile);
    } catch {
      fail();
    }
  }
  function submit(pin: string) {
    if (!choice) return;
    try {
      if (!proof) {
        setMismatch(false);
        setProof(device.challenge(pin));
        return;
      }
      if (!device.confirm(proof, pin)) {
        setMismatch(true);
        setProof(undefined);
        return;
      }
      if (google && !setup.valid()) return setup.cancel();
      device.enroll(choice, proof, pin, opening);
      ready(choice, true, google);
    } catch {
      fail();
    }
  }
  if (!choice) {
    const banner = Math.min(width * 0.75, Math.max(175, height * 0.35), 350);
    return (
      <SafeAreaView style={styles.welcome} edges={["top", "left", "right"]}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.scene}>
          <View style={styles.sky}>
            <Button
              accessibilityLabel={language === "en" ? "Bahasa Indonesia" : "English"}
              onPress={() => setLanguage(language === "en" ? "id" : "en")}
              style={styles.locale}
            >
              <Text style={styles.alt}>{language === "en" ? "ID" : "EN"}</Text>
            </Button>
            <View style={styles.brand}>
              <Text
                accessibilityRole="header"
                style={[styles.wordmark, { fontSize: Math.min(70, (width * 0.18) / fontScale) }]}
              >
                Noto<Text style={styles.gold}>.</Text>
              </Text>
              <Text style={styles.tagline}>Noto urip, noto financial.</Text>
            </View>
            <View importantForAccessibility="no-hide-descendants" style={{ height: banner }}>
              <Horizon />
            </View>
          </View>
          <SafeAreaView edges={["bottom"]} style={styles.bottom}>
            <View style={styles.actions}>
              <Text style={[ui.title, styles.center]} accessibilityRole="header">
                {switching ? t.savedProfiles : t.welcome}
              </Text>
              {device.provider && (
                <Button
                  disabled={status === "busy"}
                  onPress={() => choose("fresh", true)}
                  style={[styles.option, styles.primary]}
                >
                  <Text style={[ui.heading, styles.inverse, styles.center]}>
                    {status === "busy" ? t.googleWait : t.googleLogin}
                  </Text>
                </Button>
              )}
              {(device.provider
                ? (["demo", "fresh", "guided"] as const).filter(
                    (p) => p === "demo" || (showSaved && existing.includes(p)),
                  )
                : (["demo", "fresh", "guided"] as const)
              ).map((p) => (
                <Button
                  key={p}
                  disabled={status === "busy"}
                  accessibilityHint={existing.includes(p) ? t.enterPin : t.newPin}
                  onPress={() => choose(p)}
                  style={[styles.option, !device.provider && p === "demo" && styles.primary]}
                >
                  <Icon
                    name={
                      existing.includes(p)
                        ? "lock"
                        : p === "demo"
                          ? "wallet"
                          : p === "fresh"
                            ? "plus"
                            : "allocation"
                    }
                    tint={!device.provider && p === "demo" ? color.cream : color.action}
                  />
                  <Text
                    style={[
                      ui.heading,
                      styles.center,
                      styles.shrink,
                      !device.provider && p === "demo" && styles.inverse,
                    ]}
                  >
                    {device.provider && p === "fresh" ? t.localDevice : t[p]}
                  </Text>
                </Button>
              ))}
              {device.provider && !showSaved && existing.some((p) => p !== "demo") && (
                <Button onPress={() => setShowSaved(true)}>
                  <Text style={[ui.link, styles.center]}>{t.savedProfiles}</Text>
                </Button>
              )}
              <Text style={[ui.body, styles.center]}>
                {status === "failed" ? t.googleError : device.provider ? t.googlePlan : t.localOnly}
              </Text>
            </View>
          </SafeAreaView>
        </ScrollView>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={ui.grow} behavior="height">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.setup}>
          <View style={ui.row}>
            <Button accessibilityLabel={t.back} onPress={back}>
              <Icon name="back" />
            </Button>
            <Text style={[ui.label, ui.grow]}>{google ? t.googleLogin : t[choice]}</Text>
          </View>
          {guided ? (
            <>
              <Text style={ui.title}>{t.guided}</Text>
              <Text style={ui.body}>{t.setupInfo}</Text>
              <TextInput
                style={styles.field}
                placeholderTextColor={color.muted}
                accessibilityLabel={t.accountName}
                placeholder={t.accountName}
                maxLength={32}
                value={name}
                onChangeText={setName}
                autoComplete="off"
                autoCorrect={false}
                returnKeyType="done"
              />
              <Text style={ui.label}>{t.opening}</Text>
              <Text style={styles.value}>{formatMoney(Number(digits), "IDR", language)}</Text>
              <Keypad value={digits} onChange={setDigits} />
              <Button
                disabled={!name.trim()}
                style={styles.primary}
                onPress={() => {
                  setOpening({ name: name.trim(), amount: Number(digits) });
                  setDigits("");
                  setName("");
                }}
              >
                <Text style={[ui.label, !!name.trim() && styles.inverse]}>{t.continuePin}</Text>
              </Button>
            </>
          ) : (
            <>
              <View style={styles.lock}>
                <Icon name="lock" size={32} tint={color.action} />
              </View>
              <Text style={[ui.title, styles.center]} accessibilityRole="header">
                {proof ? t.againPin : t.newPin}
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                style={[ui.body, styles.center, mismatch && styles.error]}
              >
                {mismatch ? t.mismatch : proof ? t.pinAgain : t.pinHint}
              </Text>
              <PinPad key={proof ? "confirm" : "create"} submit={submit} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  welcome: { flex: 1, height: "100%", backgroundColor: "#412619" },
  scene: { flexGrow: 1, backgroundColor: color.ivory },
  sky: { flexGrow: 1, backgroundColor: "#412619", justifyContent: "space-between" },
  brand: { ...ui.center, paddingHorizontal: space.page, paddingBottom: 18 },
  wordmark: { fontFamily: font.heavy, letterSpacing: -3, color: color.cream },
  gold: { color: color.gold },
  tagline: {
    fontFamily: font.body,
    fontSize: 16,
    textAlign: "center",
    color: color.cream,
    marginTop: 5,
  },
  locale: { alignSelf: "flex-end", marginRight: space.md },
  alt: { ...ui.label, color: color.cream },
  bottom: { backgroundColor: color.ivory },
  actions: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 480,
    paddingHorizontal: space.xl,
    paddingBottom: space.lg,
    gap: 12,
  },
  option: {
    ...ui.row,
    ...shadow,
    backgroundColor: color.paper,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primary: {
    backgroundColor: color.coffee,
    padding: 14,
    borderRadius: 18,
  },
  center: { textAlign: "center" },
  shrink: { flexShrink: 1 },
  inverse: { color: color.cream },
  screen: { flex: 1, backgroundColor: color.ivory },
  setup: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    justifyContent: "center",
    padding: space.page,
    gap: space.md,
  },
  field: {
    ...ui.label,
    minHeight: 52,
    backgroundColor: color.paper,
    borderColor: color.muted,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  value: { ...ui.amount, fontSize: 23 },
  lock: {
    ...ui.center,
    width: 64,
    height: 64,
    alignSelf: "center",
    borderRadius: 32,
    backgroundColor: color.sand,
  },
  error: { color: color.negative },
});
