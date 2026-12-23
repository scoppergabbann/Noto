import { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import { color, font, space, ui } from "../ui/theme";

export const SPLASH_TIMINGS = {
  wallet: 1000,
  wordmark: 2000,
  tagline: 3000,
  exit: 4000,
  done: 5000,
} as const;

type Props = {
  reducedMotion: boolean;
  onFinish: () => void;
};

/**
 * Pengalaman pembukaan aplikasi 5 detik (cold start saja).
 * 0–1 dtk: background ivory (#FAF9F7)
 * 1–2 dtk: ikon dompet muncul
 * 2–3 dtk: tulisan Noto. muncul
 * 3–4 dtk: tagline Noto urip, noto finansial. muncul
 * 4–5 dtk: transisi halus menuju aplikasi
 *
 * Tidak menampilkan saldo atau data pribadi apa pun.
 */
export function Splash({ reducedMotion, onFinish }: Props) {
  const [stage, setStage] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [walletOpacity] = useState(() => new Animated.Value(0));
  const [wordmarkOpacity] = useState(() => new Animated.Value(0));
  const [taglineOpacity] = useState(() => new Animated.Value(0));
  const [screenOpacity] = useState(() => new Animated.Value(1));
  const reducedRef = useRef(reducedMotion);
  const finishRef = useRef(onFinish);

  useEffect(() => {
    reducedRef.current = reducedMotion;
    finishRef.current = onFinish;
  }, [reducedMotion, onFinish]);

  useEffect(() => {
    const animateIn = (value: Animated.Value) => {
      if (reducedRef.current) {
        value.setValue(1);
        return;
      }
      Animated.timing(value, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }).start();
    };

    const timers = [
      setTimeout(() => {
        setStage(1);
        animateIn(walletOpacity);
      }, SPLASH_TIMINGS.wallet),
      setTimeout(() => {
        setStage(2);
        animateIn(wordmarkOpacity);
      }, SPLASH_TIMINGS.wordmark),
      setTimeout(() => {
        setStage(3);
        animateIn(taglineOpacity);
      }, SPLASH_TIMINGS.tagline),
      setTimeout(() => {
        setStage(4);
        if (!reducedRef.current) {
          Animated.timing(screenOpacity, {
            toValue: 0,
            duration: SPLASH_TIMINGS.done - SPLASH_TIMINGS.exit,
            useNativeDriver: true,
          }).start();
        }
      }, SPLASH_TIMINGS.exit),
      setTimeout(() => {
        finishRef.current();
      }, SPLASH_TIMINGS.done),
    ];

    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [screenOpacity, taglineOpacity, walletOpacity, wordmarkOpacity]);

  return (
    <Animated.View
      testID="noto-splash"
      accessibilityLabel="Noto. Noto urip, noto finansial."
      style={[styles.overlay, { opacity: screenOpacity }]}
    >
      <View style={styles.content}>
        <Animated.View
          testID="splash-wallet"
          style={{
            opacity: reducedMotion ? (stage >= 1 ? 1 : 0) : walletOpacity,
          }}
        >
          <Image
            source={require("../../assets/wallet.png")}
            style={styles.wallet}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </Animated.View>
        <Animated.View
          testID="splash-wordmark"
          style={[
            styles.brandRow,
            { opacity: reducedMotion ? (stage >= 2 ? 1 : 0) : wordmarkOpacity },
          ]}
        >
          <Text style={styles.brand}>Noto</Text>
          <View style={styles.dot} />
        </Animated.View>
        <Animated.View
          testID="splash-tagline"
          style={{
            opacity: reducedMotion ? (stage >= 3 ? 1 : 0) : taglineOpacity,
          }}
        >
          <Text style={styles.tagline}>Noto urip, noto finansial.</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    ...ui.center,
    backgroundColor: color.ivory,
    zIndex: 100,
  },
  content: {
    ...ui.center,
    gap: space.sm,
    paddingHorizontal: space.xl,
  },
  wallet: {
    width: 116,
    height: 116,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
    marginTop: space.xs,
  },
  brand: {
    fontSize: 38,
    fontFamily: font.heavy,
    color: color.ink,
    letterSpacing: -1.8,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: color.caramel,
  },
  tagline: {
    fontFamily: font.body,
    fontSize: 15,
    color: color.muted,
    textAlign: "center",
    marginTop: 2,
  },
});
