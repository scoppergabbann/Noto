import { useState } from "react";
import { Text, View, TextInput, Image } from "react-native";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { Card, Button } from "../ui/components";
import { Sheet } from "../ui/Sheet";
import { color, ui } from "../ui/theme";
import { formatMoney, dictionary } from "../ui/copy";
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
  const [name, setName] = useState(settings.name);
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
      preferences({ name: name.trim(), labels });
      setError(false);
      setSaved(true);
      choose(undefined);
    } catch {
      setError(true);
    }
  }
  const accounts = activity.book.accounts.filter((a) => a.archived);
  const audit = Array.from(activity.history, ([id, list]) => ({ id, list })).filter(
    (a) => a.list.length > 1,
  );
  return (
    <Sheet
      title={current ? t[current] : t.settings}
      full
      onBack={() => (current ? choose(undefined) : show("profile"))}
    >
      {error && <Text style={ui.body}>{t.writeError}</Text>}
      {current ? (
        <>
          <Text style={ui.body}>
            {t.categoryCode} · {current}
          </Text>
          <Field label={t.renameCategory} maxLength={32} value={label} set={rename} />
          <Text style={ui.heading}>{t.icon}</Text>
          <View style={styles.wrap}>
            {icons.map((k) => (
              <Button
                key={k}
                onPress={() => setIcon(k)}
                accessibilityLabel={t.icon + " " + k}
                accessibilityState={{ selected: icon === k }}
                style={icon === k ? styles.selected : styles.action}
              >
                <Icon name={k} tint={icon === k ? color.cream : color.ink} />
              </Button>
            ))}
          </View>
          <Action title={t.saveChanges} primary run={() => save(!!previous?.archived)} />
          {current !== "other" && (
            <Action
              title={previous?.archived ? t.returnChoice : t.hideChoice}
              run={() => save(!previous?.archived)}
            />
          )}
        </>
      ) : (
        <>
          <Field
            label={t.profileName}
            value={name}
            maxLength={40}
            set={(v) => {
              setName(v);
              setSaved(false);
            }}
          />
          <Action title={t.saveChanges} run={() => save(false)} primary />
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
            select={setPage}
          />
          {page === "categories" ? <Text style={ui.body}>{t.customHelp}</Text> : null}
          {(page === "categories" || page === "archived") &&
            codes
              .filter((k) => !!settings.labels[k]?.archived === (page === "archived"))
              .map((k) => (
                <Line
                  key={k}
                  label={t[k]}
                  hint={k}
                  icon={settings.labels[k]?.icon ?? k}
                  onPress={() => {
                    choose(k);
                    rename(settings.labels[k]?.label || dictionary[language][k]);
                    setIcon(settings.labels[k]?.icon ?? k);
                    setSaved(false);
                  }}
                />
              ))}
          {page === "archived" && (
            <>
              {!accounts.length && !codes.some((k) => settings.labels[k]?.archived) && (
                <Text style={ui.body}>{t.noTools}</Text>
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
              {!activity.templates.length && <Text style={ui.body}>{t.noTools}</Text>}
              {activity.templates.map((e) => (
                <Card compact key={e.id}>
                  <Line
                    label={e.merchant || e.note || t[e.kind]}
                    value={formatMoney(e.amount, e.currency, language)}
                    onPress={() => show({ action: "template", id: e.id, version: 0 })}
                  />
                  <Action title={t.dropTemplate} run={() => shortcut("template", e.id, false)} />
                </Card>
              ))}
            </>
          )}
          {page === "audit" && (
            <>
              {!audit.length && <Text style={ui.body}>{t.noTools}</Text>}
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
    <Card compact>
      <Text style={ui.label}>{t.localSave}</Text>
      {status ? (
        <>
          <Text style={ui.body}>
            {t.lastVerified} · {new Date(status.checkedAt).toLocaleString(
              language === "id" ? "id-ID" : "en-GB",
              { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" },
            )}
          </Text>
          <Text style={ui.label}>{status.current ? t.backupCurrent : t.backupChanged}</Text>
        </>
      ) : (
        <Text style={ui.body}>{t.noVerifiedFile}</Text>
      )}
      <Text style={ui.body}>{t.backupGuide}</Text>
    </Card>
  );
}

export function Files({ totals }: { totals: Totals }) {
  const { files, capture } = useAccess();
  const { t, show } = useDemo();
  const [selected, setSelected] = useState(() => files.selected());
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState<ActionName>();
  const [receipt, setReceipt] = useState("");
  const [picture, setPicture] = useState("");
  const [grid, setGrid] = useState<Grid>();
  function reset() {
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
      <Sheet title={t.files} onBack={() => show("profile")}>
        <Text style={ui.body}>{t.noAccess}</Text>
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
      title={t.files}
      full
      onBack={() => {
        if (selected || receipt || picture) reset();
        else show("profile");
      }}
    >
      {error && <Text style={{ ...ui.body, color: color.negative }}>{t.fileError}</Text>}
      {busy ? (
        <Text style={ui.body}>{t.busy}</Text>
      ) : picture ? (
        <Image
          source={{ uri: picture }}
          resizeMode="contain"
          style={{ width: "100%", height: 360 }}
        />
      ) : selected ? (
        <Card>
          <Text style={ui.heading}>
            {selected.kind.toUpperCase()} · {Math.ceil(selected.bytes.length / 1024)} KB
          </Text>
          {selected.kind === "attachment" ? (
            <>
              <Text style={ui.body}>{t.attachHelp}</Text>
              {totals.activity.rows
                .filter((r) => r.event.kind !== "gold" && !totals.attachments.includes(r.id))
                .map((row) => (
                  <Line
                    key={row.id}
                    label={row.event.merchant || t[row.event.kind]}
                    hint={row.event.date + " · " + row.account}
                    onPress={() => {
                      setReceipt(row.id);
                      open(selected);
                    }}
                  />
                ))}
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
          <View style={{ backgroundColor: color.coffee, padding: 16, borderRadius: 16, gap: 6 }}>
            <Text style={[ui.heading, { color: color.cream }]}>
              {totals.cipherVersion ? "SQLCipher · " + totals.cipherVersion : t.plainDemo}
            </Text>
            <Text style={[ui.body, { color: color.cream }]}>{t.dataWarning}</Text>
          </View>
          <BackupStatus key={totals.reviewedAt} />
          <Action title={t.makeBackup} primary run={() => setTask("backup")} />
          <Text style={ui.body}>{t.recoveryInfo}</Text>
          <Line icon="refresh" label={t.openBackup} onPress={() => pick("backup")} />
          <Line
            icon="activity"
            label={t.importFile}
            hint={t.pendingFile}
            onPress={() => pick("rows")}
          />
          <Card compact>
            <Text style={ui.heading}>
              {t.monthTotals} · {totals.day.slice(0, 7)}
            </Text>
            <Text style={ui.body}>{t.exportHelp}</Text>
            <Line label={t.reportExcel} onPress={() => setTask("xlsx")} />
            <Line label={t.reportPdf} onPress={() => setTask("pdf")} />
          </Card>
          <Line
            icon="lock"
            label={t.attachments}
            hint={t.attachHelp}
            onPress={() => pick("attachment")}
          />
          {totals.attachments.map((id) => {
            const row = totals.activity.rows.find((r) => r.id === id);
            return row ? (
              <Line
                key={id}
                label={row.event.merchant || t[row.event.kind]}
                hint={row.event.date}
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
      title={title}
      full
      onBack={() => {
        if (pin && !done) {
          setPin(false);
          setError("");
        } else close();
      }}
    >
      {!!error && (
        <Text accessibilityRole="alert" style={{ ...ui.body, color: color.negative }}>
          {error}
        </Text>
      )}
      {busy ? (
        <Text style={ui.body}>{t.busy}</Text>
      ) : done ? (
        <>
          <Text style={ui.heading}>{task === "backup" ? t.backupShared : t.fileDone}</Text>
          <Action title={t.back} run={close} />
        </>
      ) : pin ? (
        <>
          <Text style={ui.heading}>{t.enterPin}</Text>
          <PinPad wait={wait} submit={submit} />
        </>
      ) : task === "backup" ? (
        <>
          <Text style={ui.body}>{archive ? t.storeKey : t.beforeBackup}</Text>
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
              {t.verifiedBackup} · {restore.day}
            </Text>
            <Line label={t.eventsCount} value={String(restore.count)} />
            <Line label={t.attachments} value={String(restore.attachments)} />
            <Line label={t.cash} value={formatMoney(restore.cash, "IDR", language)} />
            <Line label={t.cash} value={formatMoney(restore.usd, "USD", language)} />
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
          <Text style={ui.body}>{t.importHelp}</Text>
          <Text style={ui.body}>
            {t.categoryCode} · {codes.join(", ")}
          </Text>
          {fields.map((k) => (
            <Choice
              key={k}
              label={labels[k]}
              value={String(map[k])}
              options={[
                ["-1", t.emptyColumn],
                ...grid.headers.map((h, i) => [String(i), h] as const),
              ]}
              select={(v) => {
                setMap({ ...map, [k]: Number(v) });
                setPreview(undefined);
                setError("");
              }}
            />
          ))}
          <Action
            title={t.previewFile}
            run={() => {
              try {
                setPreview(files.previewImport(grid, map));
                setError("");
              } catch {
                setError(t.columnMap);
              }
            }}
          />
          {preview && (
            <>
              <Line label={t.importCount} value={String(preview.entries.length)} />
              <Line label={t.duplicateRows} value={String(preview.duplicates.length)} />
              {!!preview.errors.length && <Text style={ui.heading}>{t.rowIssues}</Text>}
              {preview.errors.map((e) => (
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
              {preview.entries.map((e) => (
                <Line
                  key={e.id}
                  label={e.date + " · " + t[e.kind === "income" ? "income" : "expense"]}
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
              {!!preview.entries.length && !preview.errors.length && proceed(t.importSave)}
            </>
          )}
        </>
      ) : task === "attach" ? (
        <>
          <Text style={ui.body}>{t.attachHelp}</Text>
          {proceed(t.attachSave)}
        </>
      ) : (
        <>
          <Text style={ui.heading}>
            {totals.day.slice(0, 7)} · {currency}
          </Text>
          <Text style={ui.body}>{t.exportHelp}</Text>
          {proceed(t.shareReport)}
        </>
      )}
    </Sheet>
  );
}
