import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { Text, TextInput, View } from "react-native";
import type { CloudVault, VaultItem } from "../data/cloudVault";
import { useAccess } from "../ui/access";
import { Button, ProtectedAmount } from "../ui/components";
import { useDemo } from "../ui/session";
import { displayDate } from "../ui/copy";
import { color, iconTone, radius, space, ui } from "../ui/theme";
import { Action, Line, styles } from "./WalletParts";
import { PinPad } from "./Pin";

type Task = "key" | "connect" | "save" | "restore" | "files";
type Preview = Awaited<ReturnType<CloudVault["preview"]>>;
export function ArchivePanel({
  vault,
  onArchive,
}: {
  vault: CloudVault;
  onArchive: (open: boolean) => void;
}) {
  useSyncExternalStore(vault.subscribe, vault.snapshot);
  const { language, t } = useDemo();
  const { wait, reloadData, totals, sync } = useAccess();
  const { ready, busy, auto, at, failed } = vault.view();
  const [limit, setLimit] = useState(5);
  const [details, setDetails] = useState(false);
  const [rows, setRows] = useState<VaultItem[]>();
  const history = [...(rows ?? [])].sort((a, b) => b.at - a.at);
  const latest = history.find((r) => r.kind === "daily" || r.kind === "manual");
  const open = rows !== undefined;
  useLayoutEffect(() => {
    onArchive(open);
    return () => onArchive(false);
  }, [open, onArchive]);
  const [pin, setPin] = useState<Task>();
  const [preview, setPreview] = useState<Preview>();
  const [key, setKey] = useState("");
  const [error, setError] = useState(false);
  const [done, setDone] = useState("");
  const id = language === "id";
  const date = (ms: number) =>
    new Date(ms).toLocaleString(id ? "id-ID" : "en-GB", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) + " WIB";
  const purpose = {
    key: t.recoveryKey,
    connect: id ? "Hubungkan kunci pemulihan" : "Connect recovery key",
    save: id ? "Cadangkan sekarang" : "Back up now",
    files: id ? "Pulihkan lampiran yang hilang saja" : "Restore missing attachments only",
    restore: id ? "Ganti profil lokal" : "Replace local profile",
  };
  const labels = {
    manual: id ? "Manual" : "Manual",
    daily: id ? "Harian" : "Daily",
    safety: id ? "Sebelum pemulihan" : "Before restore",
    files: id ? "Lampiran" : "Attachments",
  };
  useEffect(() => () => vault.discard(), [vault]);
  useEffect(() => {
    if (!preview) return;
    const timer = setTimeout(() => {
      vault.discard();
      setPreview(undefined);
      setPin(undefined);
      setError(true);
    }, 120000);
    return () => clearTimeout(timer);
  }, [vault, preview]);
  useEffect(() => {
    if (!key) return;
    const timeout = setTimeout(() => {
      setKey("");
      setPin((current) => (current === "connect" ? undefined : current));
    }, 120000);
    return () => clearTimeout(timeout);
  }, [key, ready, rows]);
  const run = async (fn: () => Promise<void>) => {
    setError(false);
    setDone("");
    try {
      await fn();
    } catch {
      setError(true);
    }
  };
  const refresh = () => void run(async () => setRows(await vault.list()));
  const close = () => {
    vault.discard();
    setRows(undefined);
    setLimit(5);
    setDetails(false);
    setKey("");
    setPreview(undefined);
    setPin(undefined);
    setError(false);
    setDone("");
  };
  const submit = (code: string) =>
    void run(async () => {
      if (pin === "key") {
        setKey(vault.key(code));
      }
      if (pin === "connect") {
        await vault.connect(code, key);
        setKey("");
        const available = await vault.list();
        setRows(available);
        setDone(
          available.length
            ? id
              ? "Kunci terhubung. Pilih cadangan di riwayat dan periksa isinya sebelum memulihkan."
              : "Key connected. Select a backup in history and review it before restoring."
            : id
              ? "Kunci tersimpan di perangkat. Pilih Cadangkan sekarang untuk membuat salinan."
              : "Key saved on device. Choose Back up now to create a copy.",
        );
      }
      if (pin === "save") {
        await vault.save(code);
        setRows(await vault.list());
        setDone(id ? "Cadangan berhasil diverifikasi." : "Backup verified.");
      }
      if ((pin === "restore" || pin === "files") && preview) {
        await vault.restore(code, preview, pin === "files");
        setPreview(undefined);
        reloadData();
        setDone(
          pin === "files"
            ? id
              ? "Lampiran dipulihkan."
              : "Attachments restored."
            : id
              ? "Profil dipulihkan. Sinkronisasi dan cadangan otomatis telah dinonaktifkan."
              : "Profile restored. Sync and automatic backup are off.",
        );
        setRows(undefined);
      }
      setPin(undefined);
    });
  return (
    <View style={styles.stack}>
      <Line
        icon="lock"
        label={id ? "Cadangan dan lampiran" : "Backups and attachments"}
        hint={at ? (id ? "Terakhir disimpan " : "Last saved ") + date(at) : undefined}
      />
      {!pin && !preview && (
        <View
          style={{
            padding: space.md,
            borderRadius: radius.key,
            backgroundColor: auto ? iconTone.mint.surface : color.canvas,
          }}
        >
          <Text style={[ui.label, { color: auto ? iconTone.mint.ink : color.muted }]}>
            {id ? "Cadangan otomatis" : "Automatic backup"} · {auto ? t.captureOn : t.captureOff}
          </Text>
        </View>
      )}
      {Boolean(done) && (
        <Text accessibilityLiveRegion="polite" style={ui.label}>
          {done}
        </Text>
      )}
      {(error || failed) && (
        <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
          {id
            ? "Proses gagal. Periksa PIN, kunci pemulihan, koneksi, dan batas arsip 6 MB. Jika isi profil berubah, buka kembali pratinjau."
            : "Failed. Check PIN, recovery key, connection and the 6 MB limit. Reopen the preview after profile changes."}
        </Text>
      )}
      {busy ? (
        <Text style={ui.body}>{id ? "Memeriksa penyimpanan…" : "Checking storage…"}</Text>
      ) : pin ? (
        <>
          <Text style={[ui.heading, pin === "restore" && styles.warn]}>{purpose[pin]}</Text>
          {pin === "restore" && (
            <Text style={[ui.body, styles.warn]}>
              {id
                ? "Data lokal akan diganti. Sinkronisasi dan cadangan otomatis akan dimatikan."
                : "Local data will be replaced. Sync and automatic backups will be turned off."}
            </Text>
          )}
          <Text style={ui.label}>
            {id ? "Konfirmasi dengan PIN lokal" : "Confirm with local PIN"}
          </Text>
          <PinPad submit={submit} wait={wait} />
          <Action
            title={id ? "Batal" : "Cancel"}
            run={() => {
              setPin(undefined);
              setError(false);
            }}
          />
        </>
      ) : !rows ? (
        <>
          <Text style={ui.body}>
            {id
              ? "Simpan salinan profil dan lampiran terenkripsi, atau periksa cadangan sebelum memulihkan data."
              : "Save encrypted copies of your profile and attachments, or review a backup before restoring."}
          </Text>
          <Action primary title={id ? "Buka cadangan cloud" : "Open cloud backups"} run={refresh} />
        </>
      ) : (
        <>
          {preview ? (
            <>
              <Text style={ui.heading}>
                {id ? "Pratinjau" : "Preview"} · {displayDate(preview.day, language)}
              </Text>
              <View
                style={{
                  backgroundColor: color.canvas,
                  borderRadius: radius.key,
                  paddingHorizontal: space.md,
                }}
              >
                <Line label={id ? "Lampiran" : "Attachments"} value={String(preview.attachments)} />
                <Line
                  label={id ? "Lampiran yang bisa dipulihkan" : "Recoverable attachments"}
                  value={String(preview.missing)}
                />
                {preview.count !== undefined && (
                  <>
                    {totals && (
                      <Line
                        label={id ? "Catatan di HP ini" : "Records on this device"}
                        value={String(totals.activity.book.events.length)}
                      />
                    )}
                    <Line
                      label={id ? "Catatan di cadangan" : "Records in backup"}
                      value={String(preview.count)}
                    />
                  </>
                )}
              </View>
              {preview.count !== undefined && (
                <>
                  <Text style={ui.label}>{id ? "Saldo kas" : "Cash balances"}</Text>
                  <ProtectedAmount visible minor={preview.cash} currency="IDR" />
                  <ProtectedAmount visible minor={preview.usd} currency="USD" />
                </>
              )}
              <Text style={ui.body}>
                {id
                  ? "Noto menyimpan dan memeriksa cadangan pengaman sebelum pemulihan. Pemulihan penuh mengganti profil lokal dan mematikan sinkronisasi serta cadangan otomatis."
                  : "Noto verifies a safety copy first. A full restore replaces the local profile and turns off sync and automatic backups."}
              </Text>
              {preview.matches && (
                <Text style={ui.label}>
                  {id ? "Isi cadangan sama dengan data lokal." : "Backup matches local data."}
                </Text>
              )}
              {preview.count !== undefined && !preview.matches && sync?.view().queued && (
                <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
                  {id
                    ? "Ada perubahan yang masih mengantre. Pemulihan penuh akan mengganti data lokal dan menghapus antrean ini."
                    : "Changes are still queued. A full restore replaces local data and clears this queue."}
                </Text>
              )}
              {preview.missing > 0 && (
                <Action
                  title={
                    id ? "Pulihkan lampiran yang hilang saja" : "Restore missing attachments only"
                  }
                  run={() => setPin("files")}
                />
              )}
              {preview.count !== undefined && !preview.matches && (
                <Action
                  title={id ? "Ganti profil lokal" : "Replace local profile"}
                  run={() => setPin("restore")}
                />
              )}
              {(preview.matches || (!preview.missing && preview.count === undefined)) && (
                <Text style={ui.body}>
                  {id ? "Tidak ada data yang perlu dipulihkan." : "Nothing to restore."}
                </Text>
              )}
              <Action
                title={id ? "Kembali" : "Back"}
                run={() => {
                  vault.discard();
                  setPreview(undefined);
                }}
              />
            </>
          ) : (
            <>
              <Text style={ui.body}>
                {id
                  ? "Arsip profil dan lampiran dienkripsi sebelum dikirim ke staging. Simpan kunci 64 karakter di tempat aman di luar HP. Login Google saja tidak bisa membuka cadangan."
                  : "Profile and attachment archives are encrypted before upload to staging. Keep the 64-character key safe outside your phone. Google sign-in alone cannot unlock backups."}
              </Text>
              {key && (ready || !rows.length) ? (
                <>
                  <Text style={ui.heading}>{t.recoveryKey}</Text>
                  <Text
                    selectable
                    style={[
                      ui.label,
                      {
                        backgroundColor: color.canvas,
                        padding: space.md,
                        borderRadius: radius.key,
                      },
                    ]}
                  >
                    {key}
                  </Text>
                  {!ready && (
                    <Action
                      primary
                      title={id ? "Kunci sudah saya simpan" : "I saved my key"}
                      run={() => setPin("connect")}
                    />
                  )}
                  <Action title={id ? "Sembunyikan kunci" : "Hide key"} run={() => setKey("")} />
                </>
              ) : !ready && rows.length ? (
                <>
                  <TextInput
                    secureTextEntry
                    autoCorrect={false}
                    autoCapitalize="none"
                    autoComplete="off"
                    style={styles.input}
                    accessibilityLabel={id ? "Kunci pemulihan" : "Recovery key"}
                    placeholder={id ? "Kunci pemulihan" : "Recovery key"}
                    value={key}
                    onChangeText={setKey}
                    maxLength={64}
                  />
                  <Action
                    title={id ? "Gunakan kunci pemulihan" : "Use recovery key"}
                    run={() => setPin("connect")}
                  />
                </>
              ) : (
                <Action
                  title={
                    ready
                      ? id
                        ? "Lihat kunci"
                        : "View key"
                      : id
                        ? "Buat kunci pemulihan"
                        : "Create recovery key"
                  }
                  run={() => setPin("key")}
                />
              )}
              {ready && !key && (
                <>
                  <Action
                    title={id ? "Cadangkan sekarang" : "Back up now"}
                    primary
                    run={() => setPin("save")}
                  />
                  <Text style={ui.body}>
                    {id
                      ? "Saat aktif, Noto mencadangkan perubahan sekali sehari ketika aplikasi terbuka. Lampiran baru disimpan terpisah."
                      : "When enabled, Noto backs up changes daily while open. New attachments are saved separately."}
                  </Text>
                  <Action
                    title={
                      auto
                        ? id
                          ? "Matikan cadangan otomatis"
                          : "Turn off auto backup"
                        : id
                          ? "Aktifkan cadangan otomatis"
                          : "Enable auto backup"
                    }
                    run={() => {
                      void run(async () => {
                        vault.setAuto(!auto);
                        if (auto) return;
                        await vault.auto();
                        if (!vault.view().failed) setRows(await vault.list());
                      });
                    }}
                  />
                  <Text style={ui.heading}>
                    {id ? "Riwayat cadangan" : "Backup history"} · {rows.length}
                  </Text>
                  {!rows.length && (
                    <Text style={ui.body}>{id ? "Belum ada cadangan." : "No backups yet."}</Text>
                  )}
                  {history.slice(0, limit).map((r) => (
                    <Line
                      key={r.name}
                      icon={r.kind === "safety" ? "shield" : "cloud"}
                      label={
                        labels[r.kind] +
                        (r === latest ? (id ? " · Profil terbaru" : " · Latest profile") : "")
                      }
                      hint={date(r.at)}
                      value={Math.ceil(r.size / 1024) + " KB"}
                      onPress={() => void run(async () => setPreview(await vault.preview(r)))}
                    />
                  ))}
                  {rows.length > limit && (
                    <Action title={t.moreRows} run={() => setLimit(limit + 5)} />
                  )}
                  <Button
                    accessibilityState={{ expanded: details }}
                    onPress={() => setDetails(!details)}
                  >
                    <Text style={ui.link}>
                      {details ? t.less : id ? "Batas penyimpanan" : "Retention limits"}
                    </Text>
                  </Button>
                  {details && (
                    <Text style={ui.body}>
                      {id
                        ? "Disimpan hingga 7 cadangan harian, 4 mingguan, 7 manual, 2 pengaman dan 2 arsip lampiran."
                        : "Up to 7 daily, 4 weekly, 7 manual, 2 safety and 2 attachment archives."}
                    </Text>
                  )}
                  <Action title={id ? "Muat ulang riwayat" : "Refresh history"} run={refresh} />
                </>
              )}
            </>
          )}
          <Action title={id ? "Tutup cadangan" : "Close backups"} run={close} />
        </>
      )}
    </View>
  );
}
