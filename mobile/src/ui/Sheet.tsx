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
  TextInput,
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
  tabs,
  headerAction,
  scrollMemory,
}: {
  title: string;
  children: ReactNode;
  onBack?: () => void;
  inline?: boolean;
  full?: boolean;
  tabs?: ReactNode;
  headerAction?: ReactNode;
  scrollMemory?: { key: string; offsets: React.RefObject<Map<string, number>> };
}) {
  const { t, show, reducedMotion } = useDemo();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const restored = useRef<string | null>(null);
  // Keep profile capture settings live and avoid recreating a fading Android
  // dialog on every portfolio detail/form change.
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

  function revealInput() {
    const input = TextInput.State.currentlyFocusedInput();
    const view = scroll.current;
    if (!view || !input || !Keyboard.isVisible()) return;
    view.measureInWindow((_, top, _width, height) => {
      input.measureInWindow((_x, y, _w, h) => {
        if (view !== scroll.current || input !== TextInput.State.currentlyFocusedInput()) return;
        const bottom = Math.min(top + height, Keyboard.metrics()?.screenY ?? Infinity);
        const delta = y < top ? y - top - space.sm : Math.max(0, y + h + space.md - bottom);
        if (delta) view.scrollTo({ y: Math.max(0, offset.current + delta), animated: false });
      });
    });
  }
  useEffect(() => {
    const listener = Keyboard.addListener("keyboardDidShow", revealInput);
    return () => listener.remove();
  }, []);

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
          {headerAction}
          <Button accessibilityLabel={t.close} onPress={close}>
            <Icon name="close" />
          </Button>
        </View>
        {tabs && <View style={styles.tabs}>{tabs}</View>}
        <ScrollView
          ref={scroll}
          key={scrollMemory?.key ?? title}
          onContentSizeChange={
            scrollMemory
              ? () => {
                  if (restored.current === scrollMemory.key) return;
                  restored.current = scrollMemory.key;
                  const y = scrollMemory.offsets.current.get(scrollMemory.key) ?? 0;
                  if (y > 0) scroll.current?.scrollTo({ y, animated: false });
                }
              : undefined
          }
          onScroll={({ nativeEvent }) => {
            offset.current = nativeEvent.contentOffset.y;
            if (scrollMemory && restored.current === scrollMemory.key)
              scrollMemory.offsets.current.set(scrollMemory.key, offset.current);
          }}
          scrollEventThrottle={16}
          onFocus={revealInput}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onLayout={revealInput}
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
    backgroundColor: color.canvas,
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
  tabs: { paddingHorizontal: space.page, paddingBottom: space.sm, gap: space.sm },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: space.page, paddingTop: space.xs, gap: space.md },
});
