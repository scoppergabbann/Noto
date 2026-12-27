import { useState } from "react";
import { Text, View } from "react-native";
import {
  budgetParent,
  customKey,
  expenseCategories,
  type CustomKey,
  type CustomCategories,
} from "../../../shared/finance";
import { categories } from "../data/activity";
import { icons } from "../data/vault";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { Button, Card } from "../ui/components";
import { Icon } from "../ui/Art";
import { ui, color } from "../ui/theme";
import { Action, Choice, Field, styles } from "./WalletParts";

export function keysFor(items: CustomCategories = {}, kind: "expense" | "income", parent?: string) {
  return Object.keys(items)
    .filter(customKey)
    .filter(
      (k) =>
        !items[k].archived &&
        k.startsWith("cat:" + kind + ":") &&
        (parent
          ? budgetParent(k) === parent && parent !== k
          : kind === "income" || budgetParent(k) === k),
    );
}
const palette = ["#955235", "#247553", "#365F9C", "#984264", "#73519A", "#216D72"];
export function CategoryIcons({
  icon,
  pick,
  tone = color.action,
}: {
  icon: (typeof icons)[number];
  pick: (key: (typeof icons)[number]) => void;
  tone?: string;
}) {
  const { t } = useDemo();
  return (
    <View style={styles.stack}>
      <Text style={ui.label}>{t.icon}</Text>
      <View style={styles.wrap}>
        {icons.map((k) => (
          <Button
            key={k}
            accessibilityLabel={t.icon + " " + t[k]}
            accessibilityState={{ selected: k === icon }}
            style={{ backgroundColor: k === icon ? tone : color.canvas, borderRadius: 16 }}
            onPress={() => pick(k)}
          >
            <Icon name={k} tint={k === icon ? color.paper : tone} />
          </Button>
        ))}
      </View>
    </View>
  );
}
export function CustomCategory({
  kind,
  id,
  onSave,
  editor,
}: {
  editor?: () => void;
  kind?: "income" | "expense";
  id?: CustomKey;
  onSave?: (key: CustomKey) => void;
}) {
  const { totals, preferences, newId } = useAccess();
  const { t, language } = useDemo();
  const items = totals?.settings.custom ?? {};
  const item = id ? items[id] : undefined;
  const [open, toggle] = useState(!!editor);
  const [label, rename] = useState(item?.label ?? "");
  const [icon, pick] = useState<(typeof icons)[number]>(item?.icon ?? "other");
  const [tone, paint] = useState(item?.color ?? palette[0]);
  const [mode, change] = useState("expense");
  const [parent, choose] = useState("");
  const [error, fail] = useState(false);
  if (!totals) return null;
  const income = id ? id.startsWith("cat:income:") : (kind ?? mode) === "income";
  const add = language === "id" ? "Tambah kategori" : "Add category";
  const root = id ? budgetParent(id) : undefined;
  const hint = root && root !== id ? t[root as keyof typeof t] : income ? t.income : t.expense;
  function save(archived: boolean) {
    try {
      const name = label.trim();
      const sibling = (k: string) => (budgetParent(k) === k ? "root" : budgetParent(k));
      const prefix = income
        ? "cat:income:"
        : parent
          ? (customKey(parent) ? parent : "cat:expense:" + parent) + ":"
          : "cat:expense:";
      const key = id ?? ((prefix + newId().replaceAll("-", "")) as CustomKey);
      if (
        !name ||
        (!archived &&
          !id &&
          (income || !parent) &&
          categories[income ? "income" : "expense"].some(
            (k) => t[k].toLowerCase() === name.toLowerCase(),
          )) ||
        (!archived &&
          Object.entries(items).some(
            ([k, v]) =>
              k !== key &&
              !v.archived &&
              sibling(k) === sibling(key) &&
              v.label.toLowerCase() === name.toLowerCase(),
          ))
      )
        throw Error();
      preferences({ custom: { ...items, [key]: { label: name, icon, color: tone, archived } } });
      toggle(false);
      onSave?.(key);
      editor?.();
    } catch {
      fail(true);
    }
  }
  if (!open)
    return (
      <Button
        style={ui.row}
        onPress={() => {
          rename(item?.label ?? "");
          pick(item?.icon ?? "other");
          paint(item?.color ?? palette[0]);
          choose("");
          fail(false);
          toggle(true);
        }}
      >
        <Icon name={item?.icon ?? "plus"} tint={item?.color ?? color.action} />
        <Text style={[ui.link, ui.grow]}>{item ? item.label + " · " + hint : add}</Text>
      </Button>
    );
  return (
    <Card>
      <View style={ui.row}>
        <View style={[styles.icon, { backgroundColor: tone }]}>
          <Icon name={icon} tint={color.paper} />
        </View>
        <View style={ui.grow}>
          <Text style={ui.heading}>{label.trim() || add}</Text>
          <Text style={ui.body}>
            {!id && !income && parent ? t[parent as keyof typeof t] : hint}
          </Text>
        </View>
      </View>
      <Field label={t.renameCategory} value={label} set={rename} maxLength={32} />
      {!id && !kind && (
        <Choice
          options={[
            ["expense", t.expense],
            ["income", t.income],
          ]}
          value={mode}
          select={(value) => {
            change(value);
            choose("");
          }}
        />
      )}
      {!id && !income && (
        <Choice
          label={t.category}
          value={parent}
          select={choose}
          options={[
            ["", language === "id" ? "Kategori utama" : "Main category"],
            ...[...expenseCategories, ...keysFor(items, "expense")]
              .filter((k) => customKey(k) || !totals.settings.labels[k]?.archived)
              .map((k) => [k, t[k]] as const),
          ]}
        />
      )}
      <CategoryIcons icon={icon} pick={pick} tone={tone} />
      <Text style={ui.label}>{language === "id" ? "Warna" : "Color"}</Text>
      <View style={styles.wrap}>
        {palette.map((c, i) => (
          <Button
            key={c}
            accessibilityLabel={(language === "id" ? "Warna " : "Color ") + (i + 1)}
            accessibilityState={{ selected: tone === c }}
            onPress={() => paint(c)}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: c,
                ...ui.center,
              }}
            >
              {tone === c && <Icon name="check" size={17} tint={color.paper} />}
            </View>
          </Button>
        ))}
      </View>
      {error && (
        <Text accessibilityRole="alert" style={ui.body}>
          {language === "id"
            ? "Gagal menyimpan. Periksa nama dan kategori yang sudah ada."
            : "Unable to save. Check the name and existing categories."}
        </Text>
      )}
      <Action
        primary
        title={language === "id" ? "Simpan kategori" : "Save category"}
        run={() => save(!!item?.archived)}
      />
      {item && (
        <Action
          title={item.archived ? t.returnChoice : t.hideChoice}
          run={() => save(!item.archived)}
        />
      )}
      <Action title={t.cancelRestore} run={() => (editor ? editor() : toggle(false))} />
    </Card>
  );
}
