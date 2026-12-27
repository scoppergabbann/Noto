import { CustomCategory, CategoryIcons } from "./CustomCategory";
import { budgetParent, customKey, type CustomKey } from "../../../shared/finance";
import { useState } from "react";
import { Text, View, TextInput, Image } from "react-native";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { Card, StatusRow, Button } from "../ui/components";
import { Sheet } from "../ui/Sheet";
import { color, ui } from "../ui/theme";
import { formatMoney, dictionary, displayDate, locale } from "../ui/copy";
import { Icon } from "../ui/Art";
import { Action, Choice, Field, Line, styles, type Totals } from "./WalletParts";
import { categories } from "../data/activity";
import { icons, type Category } from "../data/vault";
import { PinPad } from "./Pin";
import type { Selection } from "../data/access";
import { fields, initialMapping, type Grid, type Mapping } from "../data/exchange";
import { table, workbook, printable } from "../data/workbook";

import { base64 } from "@scure/base";

const codes = [...new Set([...categories.expense, ...categories.income])];
export function Settings({ totals }: { totals: Totals }) {
  const { preferences, shortcut } = useAccess();
  const { t, language, show } = useDemo();
  const { settings, activity } = totals;
  const [custom, editCustom] = useState<CustomKey | "new">();
  const [remove, confirmRemove] = useState<string>();
  const [page, setPage] = useState("categories");
  const [current, choose] = useState<Category>();
  const [label, rename] = useState("");
  const [icon, setIcon] = useState<(typeof icons)[number]>("other");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const previous = current && settings.labels[current];
  function save(archived: boolean) {
    try {
      const labels = current
        ? { ...settings.labels, [current]: { label: label.trim(), icon, archived } }
        : settings.labels;
      preferences({ labels });
      setError(false);
      setSaved(true);
      choose(undefined);
    } catch {
      setError(true);
    }
  }
  const archived = page === "archived";
  const customItems = settings.custom ?? {};
  const visible = Object.keys(customItems)
    .filter(customKey)
    .filter((k) => customItems[k].archived === archived);
  function categoryGroup(kind: "expense" | "income") {
    const builtins = categories[kind].filter(
      (k) => (kind === "expense" || k !== "other") && !!settings.labels[k]?.archived === archived,
    );
    const items = visible.filter((k) => k.startsWith("cat:" + kind + ":"));
    const roots: (Category | CustomKey)[] = [
      ...builtins,
      ...items.filter((k) => !budgetParent(k) || budgetParent(k) === k),
    ];
    const children = new Map<string, CustomKey[]>();
    const orphans: CustomKey[] = [];
    for (const k of items) {
      const parent = budgetParent(k);
      if (!parent || parent === k) continue;
      if (!roots.some((root) => root === parent)) orphans.push(k);
      else children.set(parent, [...(children.get(parent) ?? []), k]);
    }
    if (!roots.length && !orphans.length) return null;
    function row(k: Category | CustomKey, nested = false) {
      if (!customKey(k))
        return (
          <Line
            key={k}
            label={t[k]}
            icon={settings.labels[k]?.icon ?? k}
            onPress={() => {
              choose(k);
              rename(settings.labels[k]?.label || dictionary[language][k]);
              setIcon(settings.labels[k]?.icon ?? k);
              setSaved(false);
              setError(false);
            }}
          />
        );
      const item = customItems[k];
      const parent = budgetParent(k);
      return (
        <Button
          key={k}
          style={[styles.line, nested && { marginLeft: 24 }]}
          onPress={() => {
            editCustom(k);
            setSaved(false);
          }}
        >
          <View style={[styles.icon, { backgroundColor: item.color + "18" }]}>
            <Icon name={item.icon} tint={item.color} size={20} />
          </View>
          <View style={ui.grow}>
            <Text style={ui.label}>{item.label}</Text>
            {!nested && parent && parent !== k && (
              <Text style={ui.body}>{t[parent as keyof typeof t]}</Text>
            )}
          </View>
          <Icon name="next" tint={color.muted} size={16} />
        </Button>
      );
    }
    return (
      <Card compact>
        <Text style={ui.heading}>{t[kind]}</Text>
        {roots.flatMap((k) => [
          row(k),
          ...(children.get(k) ?? []).map((child) => row(child, true)),
        ])}
        {orphans.map((k) => row(k))}
      </Card>
    );
  }
  const accounts = activity.book.accounts.filter((a) => a.archived);
  const audit = Array.from(activity.history, ([id, list]) => ({ id, list })).filter(
    (a) => a.list.length > 1,
  );
  return (
    <Sheet
      title={
        custom
          ? custom === "new"
            ? t.newCategory
            : customItems[custom].label
          : current
            ? t[current]
            : t.settings
      }
      inline
      full
      onBack={() => {
        setError(false);
        if (custom) editCustom(undefined);
        else if (current) choose(undefined);
        else show("profile");
      }}
    >
      {error && <Text style={ui.body}>{t.writeError}</Text>}
      {custom ? (
        <CustomCategory
          key={custom}
          id={custom === "new" ? undefined : custom}
          editor={() => editCustom(undefined)}
          onSave={() => setSaved(true)}
        />
      ) : current ? (
        <Card>
          <View style={ui.row}>
            <View style={[styles.icon, { backgroundColor: color.sand }]}>
              <Icon name={icon} tint={color.action} />
            </View>
            <Text style={[ui.heading, ui.grow]}>
              {label.trim() || dictionary[language][current]}
            </Text>
          </View>
          <Field label={t.renameCategory} maxLength={32} value={label} set={rename} />
          <CategoryIcons icon={icon} pick={setIcon} />
          <Action title={t.saveChanges} primary run={() => save(!!previous?.archived)} />
          {current !== "other" && (
            <Action
              title={previous?.archived ? t.returnChoice : t.hideChoice}
              run={() => save(!previous?.archived)}
            />
          )}
        </Card>
      ) : (
        <>
          {saved && (
            <Text accessibilityLiveRegion="polite" style={ui.body}>
              {t.toolsSaved}
            </Text>
          )}
          <Choice
            options={(["categories", "templates", "archived", "audit"] as const).map((k) => [
              k,
              t[k],
            ])}
            value={page}
            select={(next) => {
              setPage(next);
              setSaved(false);
              confirmRemove(undefined);
              setError(false);
            }}
          />
          {page === "categories" && (
            <Button
              style={[styles.primary, ui.row]}
              onPress={() => {
                editCustom("new");
                setSaved(false);
              }}
            >
              <Icon name="plus" tint={color.cream} size={20} />
              <Text style={[ui.label, styles.light]}>{t.newCategory}</Text>
            </Button>
          )}
          {(page === "categories" || archived) && (
            <>
              {categoryGroup("expense")}
              {categoryGroup("income")}
            </>
          )}
          {page === "archived" && (
            <>
              {!accounts.length &&
                !Object.values(settings.custom ?? {}).some((v) => v.archived) &&
                !codes.some((k) => settings.labels[k]?.archived) && (
                  <StatusRow icon="info" text={t.noTools} />
                )}
              {accounts.map((a) => (
                <Line
                  label={a.name}
                  key={a.id}
                  hint={a.currency}
                  onPress={() => show({ wallet: "archive", id: a.id, currency: a.currency })}
                />
              ))}
            </>
          )}
          {page === "templates" && (
            <>
              {!activity.templates.length && (
                <Card>
                  <Text style={ui.heading}>{t.templates}</Text>
                  <StatusRow icon="info" text={t.emptyTemplates} />
                </Card>
              )}
              {activity.templates.map((e) => (
                <Card compact key={e.id}>
                  <Line
                    label={e.merchant || e.note || t[e.kind]}
                    icon={e.kind === "income" ? "income" : "wallet"}
                    hint={t[e.kind]}
                    value={formatMoney(e.amount, e.currency, language)}
                    onPress={() => show({ action: "template", id: e.id, version: 0 })}
                  />
                  {remove === e.id ? (
                    <>
                      <Text style={ui.body}>{t.removeTemplateHint}</Text>
                      <View style={ui.row}>
                        <Button style={ui.grow} onPress={() => confirmRemove(undefined)}>
                          <Text style={ui.link}>{t.cancelRestore}</Text>
                        </Button>
                        <Button
                          style={ui.grow}
                          onPress={() => {
                            try {
                              shortcut("template", e.id, false);
                              confirmRemove(undefined);
                              setError(false);
                            } catch {
                              setError(true);
                            }
                          }}
                        >
                          <Text style={[ui.label, styles.warn]}>{t.dropTemplate}</Text>
                        </Button>
                      </View>
                    </>
                  ) : (
                    <Button onPress={() => confirmRemove(e.id)}>
                      <Text style={ui.link}>{t.dropTemplate}</Text>
                    </Button>
                  )}
                </Card>
              ))}
            </>
          )}
          {page === "audit" && (
            <>
              {!audit.length && <StatusRow icon="info" text={t.noTools} />}
              {audit.map((a) => (
                <Card key={a.id} compact>
                  {a.list.map((e) => (
                    <Line
                      key={e.version}
                      label={e.day + " · v" + e.version}
                      hint={e.kind + " · " + (e.state === "posted" ? t.posted : t.deleted)}
                      value={formatMoney(e.amount, e.currency, language)}
                    />
                  ))}
                </Card>
              ))}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

type ActionName = "backup" | "restore" | "import" | "xlsx" | "pdf" | "attach";
function nativeFiles() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- only Android file actions load these modules
  return require("../data/deviceFiles") as typeof import("../data/deviceFiles");
}
function period(day: string, language: "id" | "en") {
  return new Date(day + "T00:00:00Z").toLocaleDateString(locale[language], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
function Details({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button style={ui.row} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
        <Text style={[ui.link, ui.grow]}>{label}</Text>
        <View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
          <Icon name="next" size={16} tint={color.action} />
        </View>
      </Button>
      {open && children}
    </>
  );
}
function BackupStatus() {
  const { files } = useAccess();
  const { t, language } = useDemo();
  const [status] = useState(() => {
    try {
      return files.backupStatus();
    } catch {
      return null;
    }
  });
  return (
    <View style={styles.stack}>
      <Text style={ui.label}>{t.localSave}</Text>
      {status ? (
        <>
          <Text style={ui.body}>
            {t.lastVerified} ·{" "}
            {new Date(status.checkedAt).toLocaleString(language === "id" ? "id-ID" : "en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
          <Text style={ui.label}>{status.current ? t.backupCurrent : t.backupChanged}</Text>
        </>
      ) : (
        <StatusRow icon="info" text={t.noVerifiedFile} />
      )}
    </View>
  );
}

export function Files({ totals }: { totals: Totals }) {
  const { files, capture } = useAccess();
  const { t, show, language, currency } = useDemo();
  const [query, search] = useState("");
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState(() => files.selected());
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState<ActionName>();
  const [receipt, setReceipt] = useState("");
  const [picture, setPicture] = useState("");
  const [grid, setGrid] = useState<Grid>();
  const candidates =
    selected?.kind === "attachment"
      ? totals.activity.rows.filter(
          (row) =>
            row.event.kind !== "gold" &&
            !totals.attachments.includes(row.id) &&
            [
              row.event.merchant,
              t[row.event.kind],
              row.account,
              row.event.date,
              displayDate(row.event.date, language),
            ]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        )
      : [];
  function reset() {
    search("");
    setLimit(10);
    files.discard();
    setSelected(null);
    setTask(undefined);
    setReceipt("");
    setPicture("");
    setGrid(undefined);
    setError(false);
  }
  async function pick(kind: "backup" | "rows" | "attachment") {
    setError(false);
    setBusy(true);
    try {
      const accept = files.fileReceiver();
      const result = await nativeFiles().pick(kind);
      if (result) {
        accept(result);
        setSelected(result);
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  function open(file: Selection) {
    try {
      if (file.kind === "csv" || file.kind === "xlsx") {
        setGrid(table(file.bytes, file.kind));
        setTask("import");
      } else setTask(file.kind === "backup" ? "restore" : "attach");
      setError(false);
    } catch {
      setError(true);
    }
  }
  if (capture.enabled || capture.pending)
    return (
      <Sheet inline full title={t.files} onBack={() => show("profile")}>
        <Card>
          <Line icon="lock" label={t.noAccess} />
        </Card>
      </Sheet>
    );
  if (task)
    return (
      <Operation
        task={task}
        file={selected}
        grid={grid}
        receipt={receipt}
        close={reset}
        totals={totals}
      />
    );
  return (
    <Sheet
      title={picture ? t.attachments : selected?.kind === "attachment" ? t.chooseReceipt : t.files}
      inline
      full
      onBack={() => {
        if (selected || receipt || picture) reset();
        else show("profile");
      }}
    >
      {error && <Text style={{ ...ui.body, color: color.negative }}>{t.fileError}</Text>}
      {busy ? (
        <StatusRow busy text={t.busy} />
      ) : picture ? (
        <Image
          source={{ uri: picture }}
          resizeMode="contain"
          style={{ width: "100%", height: 360 }}
        />
      ) : selected ? (
        <Card>
          <Text style={ui.heading}>
            {selected.kind === "attachment"
              ? t.attachments
              : selected.kind === "backup"
                ? t.openBackup
                : selected.kind.toUpperCase()}{" "}
            · {Math.ceil(selected.bytes.length / 1024)} KB
          </Text>
          {selected.kind === "attachment" ? (
            <>
              <Field
                label={t.search}
                value={query}
                set={(v) => {
                  search(v);
                  setLimit(10);
                }}
              />
              {!candidates.length && <Text style={ui.body}>{t.noResults}</Text>}
              {candidates.slice(0, limit).map((row) => (
                <Line
                  key={row.id}
                  label={row.event.merchant || t[row.event.kind]}
                  hint={displayDate(row.event.date, language) + " · " + row.account}
                  value={
                    !totals.settings.maskBalances && "amount" in row.event
                      ? formatMoney(row.event.amount, row.event.currency, language)
                      : undefined
                  }
                  onPress={() => {
                    setReceipt(row.id);
                    open(selected);
                  }}
                />
              ))}
              {limit < candidates.length && (
                <Action title={t.moreRows} run={() => setLimit(limit + 10)} />
              )}
            </>
          ) : (
            <Action
              title={selected.kind === "backup" ? t.openBackup : t.columnMap}
              primary
              run={() => open(selected)}
            />
          )}
          <Action title={t.cancelRestore} run={reset} />
        </Card>
      ) : (
        <>
          <View style={{ backgroundColor: color.coffee, padding: 18, borderRadius: 22, gap: 12 }}>
            <View style={ui.row}>
              <Icon name="calendar" tint={color.cream} />
              <View style={ui.grow}>
                <Text style={[ui.heading, { color: color.cream }]}>{t.monthlyExport}</Text>
                <Text style={[ui.label, { color: color.sand }]}>
                  {period(totals.day, language)} · {currency}
                </Text>
              </View>
            </View>
            <View style={styles.wrap}>
              {(["xlsx", "pdf"] as const).map((k) => (
                <Button
                  key={k}
                  style={[styles.option, ui.row, { flexBasis: 110 }]}
                  onPress={() => setTask(k)}
                >
                  <Text style={[ui.label, { textAlign: "center", flexShrink: 1 }]}>
                    {k === "xlsx" ? t.reportExcel : t.reportPdf}
                  </Text>
                </Button>
              ))}
            </View>
          </View>
          <Card compact>
            <Line
              icon="activity"
              label={t.importFile}
              hint={t.pendingFile}
              onPress={() => pick("rows")}
            />
            <Line
              icon="lock"
              label={t.attachments}
              hint={t.attachHelp}
              onPress={() => pick("attachment")}
            />
            {!!totals.attachments.length && (
              <Details label={t.attachmentList + " · " + totals.attachments.length}>
                {totals.attachments.map((id) => {
                  const row = totals.activity.rows.find((r) => r.id === id);
                  return row ? (
                    <Line
                      key={id}
                      label={row.event.merchant || t[row.event.kind]}
                      hint={displayDate(row.event.date, language)}
                      onPress={() => {
                        try {
                          const bytes = files.attachment(id);
                          setPicture(
                            "data:image/" +
                              (bytes[0] === 137 ? "png" : "jpeg") +
                              ";base64," +
                              base64.encode(bytes),
                          );
                        } catch {
                          setError(true);
                        }
                      }}
                    />
                  ) : null;
                })}
              </Details>
            )}
          </Card>
          <Card>
            <Line
              icon="shield"
              label={totals.cipherVersion ? t.encryptedLocal : t.plainDemo}
              hint={t.dataWarning}
            />
            <BackupStatus key={totals.reviewedAt} />
            <Action title={t.makeBackup} primary run={() => setTask("backup")} />
            <Line icon="refresh" label={t.openBackup} onPress={() => pick("backup")} />
            <Details label={t.backupDetails}>
              <Text style={ui.body}>{t.backupGuide}</Text>
              <Text style={ui.body}>{t.recoveryInfo}</Text>
              {!!totals.cipherVersion && (
                <Text style={ui.body}>SQLCipher · {totals.cipherVersion}</Text>
              )}
            </Details>
          </Card>
        </>
      )}
    </Sheet>
  );
}

function Operation({
  task,
  grid,
  receipt,
  file,
  close,
  totals,
}: {
  task: ActionName;
  grid?: Grid;
  receipt: string;
  file: Selection | null;
  close: () => void;
  totals: Totals;
}) {
  const { t, language, currency } = useDemo();
  const { files, wait, reloadData } = useAccess();
  const [column, chooseColumn] = useState<keyof Mapping>();
  const [limit, more] = useState(10);
  const target = receipt ? totals.activity.rows.find((r) => r.id === receipt) : undefined;
  const [map, setMap] = useState<Mapping>(() => initialMapping(grid?.headers ?? []));
  const [preview, setPreview] = useState<ReturnType<typeof files.previewImport>>();
  const [restore, setRestore] = useState<ReturnType<typeof files.previewRestore>>();
  const [archive, setArchive] = useState<ReturnType<typeof files.backup>>();
  const [recovery, setRecovery] = useState("");
  const [error, setError] = useState("");
  const [pin, setPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const title = {
    backup: t.makeBackup,
    restore: t.openBackup,
    import: t.importFile,
    attach: t.attachSave,
    pdf: t.reportPdf,
    xlsx: t.reportExcel,
  }[task];
  async function share(kind: "pdf" | "xlsx" | "noto", bytes: Uint8Array | string) {
    setBusy(true);
    setError("");
    try {
      await nativeFiles().send(kind, bytes, () => {
        files.selected();
      });
      setDone(true);
    } catch {
      setError(t.fileError);
    } finally {
      setBusy(false);
    }
  }
  function submit(code: string) {
    setError("");
    try {
      if (task === "backup") {
        setArchive(files.backup(code));
        setPin(false);
        return;
      }
      if (task === "pdf" || task === "xlsx") {
        const rows = files.report(code, currency);
        void share(task, task === "pdf" ? printable(rows) : workbook(rows, true));
        setPin(false);
        return;
      }
      if (task === "restore" && restore) files.restore(code, restore.token);
      else if (task === "import" && grid && preview)
        files.importRows(code, grid, map, preview.token);
      else if (task === "attach" && receipt && file) files.attach(code, receipt, file.bytes);
      else throw new Error("Missing file");
      files.discard();
      reloadData();
      setDone(true);
    } catch (e) {
      setError(e instanceof Error && e.message === "Invalid PIN" ? t.wrongPin : t.fileError);
    }
  }
  function proceed(text: string) {
    return (
      <Action
        title={text}
        primary
        run={() => {
          setPin(true);
          setError("");
        }}
      />
    );
  }
  const labels = {
    date: t.date,
    kind: t.workType,
    amount: t.amount,
    category: t.category,
    currency: t.currencyView,
    merchant: t.merchant,
    account: t.account,
  };
  const reasons = [
    "badDay",
    "badKind",
    "badCurrency",
    "invalidAmount",
    "badAccount",
    "badCategory",
    "badRow",
  ] as const;
  return (
    <Sheet
      title={preview && !pin && !done ? t.previewFile : title}
      inline
      full
      onBack={() => {
        if (pin && !done) {
          setPin(false);
          setError("");
        } else if (preview && !done) {
          setPreview(undefined);
          setError("");
        } else if (column) chooseColumn(undefined);
        else close();
      }}
    >
      {!!error && (
        <Text accessibilityRole="alert" style={{ ...ui.body, color: color.negative }}>
          {error}
        </Text>
      )}
      {busy ? (
        <StatusRow busy text={t.busy} />
      ) : done ? (
        <>
          <Card>
            <Line icon="check" label={task === "backup" ? t.backupShared : t.fileDone} />
          </Card>
          <Action title={t.back} run={close} />
        </>
      ) : pin ? (
        <>
          <Text style={ui.heading}>{t.enterPin}</Text>
          <PinPad wait={wait} submit={submit} />
        </>
      ) : task === "backup" ? (
        <>
          <Card>
            <Line icon="lock" label={archive ? t.storeKey : t.beforeBackup} />
          </Card>
          {archive ? (
            <Card>
              <Text style={ui.heading}>{t.recoveryKey}</Text>
              <Text selectable style={ui.label}>
                {archive.key}
              </Text>
              <Action title={t.saveBackup} primary run={() => share("noto", archive.bytes)} />
            </Card>
          ) : (
            proceed(t.continuePin)
          )}
        </>
      ) : task === "restore" && file ? (
        restore ? (
          <>
            <Text style={ui.heading}>
              {t.verifiedBackup} · {displayDate(restore.day, language)}
            </Text>
            <Card compact>
              <Line label={t.eventsCount} value={String(restore.count)} />
              <Line label={t.attachments} value={String(restore.attachments)} />
              <Line label={t.cash} value={formatMoney(restore.cash, "IDR", language)} />
              <Line label={t.cash} value={formatMoney(restore.usd, "USD", language)} />
            </Card>
            {restore.matches ? (
              <>
                <Text style={ui.label}>{t.backupCurrent}</Text>
                <Action title={t.back} run={close} />
              </>
            ) : (
              <>
                <Text style={{ ...ui.body, color: color.negative }}>{t.willReplace}</Text>
                {proceed(t.replaceData)}
              </>
            )}
          </>
        ) : (
          <>
            <Text style={ui.label}>{t.recoveryKey}</Text>
            <TextInput
              secureTextEntry
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete="off"
              accessibilityLabel={t.recoveryKey}
              style={styles.input}
              value={recovery}
              onChangeText={setRecovery}
            />
            <Action
              title={t.validateBackup}
              primary
              run={() => {
                try {
                  setRestore(files.previewRestore(file.bytes, recovery));
                  setRecovery("");
                  setError("");
                } catch {
                  setError(t.restoreFailed);
                }
              }}
            />
          </>
        )
      ) : task === "import" && grid ? (
        <>
          {!preview ? (
            <>
              <Card compact>
                <Line
                  icon="activity"
                  label={t.columnMap}
                  hint={t.fileRows + " · " + grid.rows.length}
                />
                <Details label={t.fileGuide}>
                  <Text style={ui.body}>{t.importHelp}</Text>
                  <Text style={ui.body}>
                    {t.categoryCode} · {codes.join(", ")}
                  </Text>
                </Details>
              </Card>
              <Card compact>
                {fields.map((k) => (
                  <View key={k}>
                    <Button
                      style={ui.row}
                      accessibilityState={{ expanded: column === k }}
                      onPress={() => chooseColumn(column === k ? undefined : k)}
                    >
                      <Text style={[ui.label, ui.grow]}>{labels[k]}</Text>
                      <Text
                        style={[ui.grow, { textAlign: "right" }, map[k] < 0 ? ui.body : ui.link]}
                      >
                        {grid.headers[map[k]] || t.emptyColumn}
                      </Text>
                      <View style={{ transform: [{ rotate: column === k ? "90deg" : "0deg" }] }}>
                        <Icon name="next" size={16} tint={color.muted} />
                      </View>
                    </Button>
                    {column === k && (
                      <Choice
                        value={String(map[k])}
                        options={[
                          ["-1", t.emptyColumn],
                          ...grid.headers.map((h, i) => [String(i), i + 1 + " · " + h] as const),
                        ]}
                        select={(v) => {
                          setMap({ ...map, [k]: Number(v) });
                          chooseColumn(undefined);
                          setError("");
                        }}
                      />
                    )}
                  </View>
                ))}
              </Card>
              <Action
                title={t.previewFile}
                primary
                run={() => {
                  try {
                    setPreview(files.previewImport(grid, map));
                    more(10);
                    chooseColumn(undefined);
                    setError("");
                  } catch {
                    setError(t.mappingError);
                  }
                }}
              />
            </>
          ) : (
            <>
              <Card compact>
                <Line label={t.importCount} value={String(preview.entries.length)} />
                <Line label={t.duplicateRows} value={String(preview.duplicates.length)} />
                <Action title={t.editMapping} run={() => setPreview(undefined)} />
              </Card>
              {!!preview.errors.length && (
                <Text style={[ui.heading, styles.warn]}>
                  {t.rowIssues} · {preview.errors.length}
                </Text>
              )}
              {preview.errors.slice(0, limit).map((e) => (
                <Text style={ui.body} key={e.row}>
                  #{e.row} ·{" "}
                  {
                    t[
                      reasons.find((k) => k === e.reason) ??
                        (e.reason === "badDate" || e.reason === "Invalid calendar day"
                          ? "badDay"
                          : "badRow")
                    ]
                  }
                </Text>
              ))}
              {preview.entries.length > limit && <Text style={ui.body}>{t.previewNotice}</Text>}
              {preview.entries.slice(0, limit).map((e) => (
                <Line
                  key={e.id}
                  label={
                    displayDate(e.date, language) +
                    " · " +
                    t[e.kind === "income" ? "income" : "expense"]
                  }
                  hint={[
                    totals.activity.book.accounts.find((a) => "account" in e && a.id === e.account)
                      ?.name,
                    e.merchant,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  value={formatMoney(e.amount, e.currency, language)}
                />
              ))}
              {Math.max(preview.entries.length, preview.errors.length) > limit && (
                <Action title={t.moreRows} run={() => more(limit + 20)} />
              )}
              {!!preview.entries.length && !preview.errors.length && proceed(t.importSave)}
            </>
          )}
        </>
      ) : task === "attach" ? (
        <>
          {target && file ? (
            <>
              <Card>
                <Line
                  icon="lock"
                  label={target.event.merchant || t[target.event.kind]}
                  hint={displayDate(target.event.date, language) + " · " + target.account}
                />
                <Image
                  resizeMode="contain"
                  style={{ width: "100%", height: 210 }}
                  source={{
                    uri:
                      "data:image/" +
                      (file.bytes[0] === 137 ? "png" : "jpeg") +
                      ";base64," +
                      base64.encode(file.bytes),
                  }}
                />
                <Text style={ui.body}>{t.attachHelp}</Text>
              </Card>
              {proceed(t.attachSave)}
            </>
          ) : (
            <Text accessibilityRole="alert" style={styles.warn}>
              {t.fileError}
            </Text>
          )}
        </>
      ) : (
        <>
          <Card>
            <Line
              icon="calendar"
              label={period(totals.day, language) + " · " + currency}
              hint={task === "pdf" ? "PDF" : "Excel · XLSX"}
            />
            <Text style={ui.body}>{t.exportHelp}</Text>
          </Card>
          {proceed(t.shareReport)}
        </>
      )}
    </Sheet>
  );
}
