import { Text, View } from "react-native";
import { Button } from "./components";
import { ui, color, radius, space } from "./theme";
export function SectionTabs({
  labels,
  second,
  select,
}: {
  labels: [string, string];
  second: boolean;
  select: (second: boolean) => void;
}) {
  return (
    <View
      style={[
        ui.row,
        {
          backgroundColor: color.line,
          borderRadius: radius.card,
          padding: space.xs,
          gap: space.xs,
          alignItems: "stretch",
        },
      ]}
    >
      {labels.map((label, i) => {
        const active = second === (i === 1);
        return (
          <Button
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            onPress={() => select(i === 1)}
            style={{
              flex: 1,
              borderRadius: radius.card,
              backgroundColor: active ? color.coffee : "transparent",
            }}
          >
            <Text
              style={[ui.label, { textAlign: "center", color: active ? color.paper : color.ink }]}
            >
              {label}
            </Text>
          </Button>
        );
      })}
    </View>
  );
}
