import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import {
  AppState,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./Art";
import { Button } from "./components";
import { useDemo } from "./session";
import { color, radius, space, ui } from "./theme";

export function Sheet({
  title,
  children,
  onBack,
  inline = false,
  full = false,
}: {
  title: string;
  children: ReactNode;
  onBack?: () => void;
  inline?: boolean;
  full?: boolean;
}) {
  const { t, show, reducedMotion } = useDemo();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Android dialogs inherit FLAG_SECURE only at creation. The profile switch
  // must stay in the Activity window so it follows both capture settings live.
  const inActivity = inline && Platform.OS === "android";
  useEffect(() => {
    if (!inActivity) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (onBack) onBack();
      else show(null);
      return true;
    });
    return () => back.remove();
  }, [inActivity, onBack, show]);
  useEffect(() => {
    const state = AppState.addEventListener("change", (next) => {
      if (next !== "active") show(null);
    });
    return () => state.remove();
  }, [show]);

  function close() {
    show(null);
  }
  const content = (
    <KeyboardAvoidingView
      behavior="height"
      style={[
        styles.overlay,
        {
          paddingTop: insets.top + 8,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
      <View
        testID="sheet-body"
        style={[styles.sheet, full && { flex: 1 }, { paddingBottom: Math.max(insets.bottom, 12) }]}
        accessibilityViewIsModal
        onAccessibilityEscape={onBack ?? close}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          {onBack && (
            <Button accessibilityLabel={t.back} onPress={onBack}>
              <Icon name="back" />
            </Button>
          )}
          <Text accessibilityRole="header" style={[ui.title, ui.grow, styles.title]}>
            {title}
          </Text>
          <Button accessibilityLabel={t.close} onPress={close}>
            <Icon name="close" />
          </Button>
        </View>
        <ScrollView
          ref={scroll}
          key={title}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onLayout={() => {
            if (Keyboard.isVisible()) scroll.current?.scrollToEnd({ animated: false });
          }}
          contentContainerStyle={styles.body}
          style={styles.scroll}
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
  if (inActivity)
    return (
      <View style={StyleSheet.absoluteFill} testID="bottom-sheet">
        {content}
      </View>
    );
  return (
    <Modal
      testID="bottom-sheet"
      transparent
      visible
      animationType={reducedMotion ? "none" : "fade"}
      onRequestClose={onBack ?? close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    backgroundColor: "rgba(36,21,14,0.46)",
  },
  sheet: {
    width: "100%",
    maxWidth: 590,
    maxHeight: "100%",
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 10,
    backgroundColor: color.ivory,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#C5B7AC",
    alignSelf: "center",
  },
  header: { ...ui.row, paddingLeft: space.page, paddingRight: space.sm, marginVertical: space.xs },
  title: { fontSize: 21 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: space.page, paddingTop: space.xs, gap: space.md },
});
