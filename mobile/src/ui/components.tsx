import { useState, type ComponentProps, type ReactNode } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, type SymbolName } from "./Art";
import { formatMoney, type Currency } from "./copy";
import { useDemo } from "./session";
import { useAccess } from "./access";
import { color, font, radius, shadow, space, ui } from "./theme";

type ButtonProps = Omit<ComponentProps<typeof Pressable>, "style" | "children"> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Button({ style, children, ...props }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.touch,
        style,
        focused && styles.focus,
        pressed && styles.pressed,
        props.disabled && styles.disabled,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Brand() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Noto" style={styles.logo}>
      <Text style={styles.brand}>Noto</Text>
      <View style={styles.dot} />
    </View>
  );
}

export function Page({
  title,
  actions,
  children,
  onRefresh,
  refreshing = false,
}: {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const { t, show } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const wrapHeader = !!actions && width / fontScale < 245;
  return (
    <SafeAreaView edges={["left", "top", "right"]} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[color.action]} />
          ) : undefined
        }
      >
        <View style={[ui.row, wrapHeader && styles.wrapHeader]}>
          <View style={wrapHeader ? styles.headingRow : ui.grow}>
            {title ? (
              <Text accessibilityRole="header" style={ui.title}>
                {title}
              </Text>
            ) : (
              <Brand />
            )}
          </View>
          {actions}
          {onRefresh && (
            <Button
              accessibilityLabel={t.refresh}
              accessibilityState={{ busy: refreshing }}
              disabled={refreshing}
              onPress={onRefresh}
            >
              <Icon name="refresh" tint={color.coffee} size={21} />
            </Button>
          )}
          <Button accessibilityLabel={t.profile} onPress={() => show("profile")}>
            <View style={styles.avatar}>
              <Text style={ui.heading}>N</Text>
            </View>
          </Button>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  return <View style={[styles.card, compact && styles.compact]}>{children}</View>;
}

type MoneyProps = {
  minor?: number;
  currency?: Currency;
  visible?: boolean;
  hero?: boolean;
  light?: boolean;
};

export function ProtectedAmount({
  minor,
  currency = "IDR",
  visible = false,
  hero,
  light,
}: MoneyProps) {
  const { t, language } = useDemo();
  const { totals } = useAccess();
  const { width, fontScale } = useWindowDimensions();
  if (!totals || !visible || minor === undefined) {
    return (
      <View
        accessible
        accessibilityLabel={t.hidden}
        style={[ui.row, styles.mask, hero && styles.largeMask]}
      >
        {Array.from({ length: 6 }, (_, index) => (
          <View
            key={index}
            style={[styles.bullet, hero && styles.largeBullet, light && styles.light]}
          />
        ))}
      </View>
    );
  }
  const text = formatMoney(minor, currency, language);
  const room = Math.min(width, 620) - space.page * 4;
  const size = Math.min(
    hero ? 30 : 15,
    (hero ? room * 0.78 : room) / (fontScale * text.length * 0.61),
  );
  return (
    <Text
      style={[
        ui.amount,
        {
          fontSize: Math.max(hero ? 18 : 14, size),
          letterSpacing: hero ? -0.55 : 0,
          maxWidth: "100%",
        },
        light && { color: color.cream },
        { flexShrink: 1 },
      ]}
    >
      {text}
    </Text>
  );
}

export function EmptyState({
  icon,
  title,
  detail,
}: {
  icon: SymbolName;
  title: string;
  detail: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.symbol}>
        <Icon name={icon} size={30} tint={color.action} />
      </View>
      <Text style={[ui.heading, styles.centered]}>{title}</Text>
      <Text style={[ui.body, styles.centered]}>{detail}</Text>
    </View>
  );
}

export function TransactionRow({ title, subtitle }: { title: string; subtitle: string }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={ui.row}>
      <View style={styles.avatar}>
        <Icon name="coffee" tint={color.coffee} />
      </View>
      <View style={ui.grow}>
        <Text style={ui.label}>{title}</Text>
        <Text style={ui.body}>{subtitle}</Text>
        {fontScale > 1.3 && <ProtectedAmount />}
      </View>
      {fontScale <= 1.3 && <ProtectedAmount />}
    </View>
  );
}

export function ModulePreview({ section }: { section: "insights" }) {
  const { t } = useDemo();
  return (
    <Page title={t[section]}>
      <Card>
        <EmptyState icon={section} title={t.soon} detail={t[`${section}Info`]} />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  touch: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.key,
  },
  focus: { outlineWidth: 3, outlineColor: color.caramel, outlineOffset: 1 },
  pressed: { opacity: 0.66 },
  disabled: { backgroundColor: color.sand },
  screen: { flex: 1, backgroundColor: color.ivory },
  wrapHeader: { flexWrap: "wrap", justifyContent: "flex-end", rowGap: 2 },
  headingRow: { width: "100%" },
  page: {
    maxWidth: 620,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: space.page,
    paddingTop: 4,
    paddingBottom: space.xl,
    gap: 10,
  },
  brand: { fontSize: 29, fontFamily: font.heavy, color: color.ink, letterSpacing: -1.4 },
  logo: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.caramel },
  avatar: {
    ...ui.center,
    height: 40,
    minWidth: 40,
    paddingHorizontal: 8,
    borderRadius: 24,
    backgroundColor: color.sand,
  },
  card: {
    backgroundColor: color.paper,
    borderRadius: radius.card,
    padding: space.page,
    gap: space.md,
    ...shadow,
  },
  compact: { paddingVertical: 10, paddingHorizontal: 14, gap: 5, borderRadius: 15 },
  mask: { gap: 4, minHeight: 22 },
  largeMask: { gap: 7, minHeight: 40 },
  bullet: { width: 6, height: 6, borderRadius: 8, backgroundColor: color.muted },
  largeBullet: { width: 13, height: 13 },
  light: { backgroundColor: color.cream },
  empty: { alignItems: "center", gap: space.sm, paddingVertical: 24 },
  symbol: {
    ...ui.center,
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 4,
    backgroundColor: color.sand,
  },
  centered: { textAlign: "center", maxWidth: 320 },
});
