import { useEffect, useRef, useSyncExternalStore } from "react";
import { Alert, Text, View } from "react-native";
import { Card, ProtectedAmount } from "../ui/components";
import type { CloudAccount } from "../data/cloudAccount";
import { scheduleSync } from "../data/autoSync";
import type { BookSync } from "../data/sync";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { ui, iconTone, space, radius } from "../ui/theme";
import { displayDate } from "../ui/copy";
import { Action, Line } from "./WalletParts";

export function AutoSync({ account, sync }: { account: CloudAccount; sync: BookSync }) {
  useSyncExternalStore(account.subscribe, account.snapshot);
  const subject = account.subject();
  const { totals, reloadData, archive } = useAccess();
  const { panel } = useDemo();
  const reload = useRef(reloadData);
  useEffect(() => {
    reload.current = reloadData;
  }, [reloadData]);
  useEffect(() => () => sync.stop(), [sync, subject]);
  useEffect(() => () => archive?.stop(), [archive, subject]);
  useEffect(() => {
    if (!subject || (panel && panel !== "profile")) return;
    return scheduleSync(
      sync,
      archive,
      () => account.subject() === subject,
      () => reload.current(),
    );
  }, [account, sync, subject, totals, panel, archive]);
  return null;
}

export function SyncPanel({ sync }: { sync: BookSync }) {
  const generation = useSyncExternalStore(sync.subscribe, sync.snapshot);
  const { language, t } = useDemo();
  const { reloadData, totals } = useAccess();
  const id = language === "id";
  const { status, enabled, queued, checked, canMerge, review, counts } = sync.view();
  const label = {
    off: id ? "Nonaktif" : "Off",
    pending: id ? "Menunggu sinkronisasi" : "Pending",
    working: id ? "Menyinkronkan…" : "Syncing…",
    synced: id ? "Tersinkron" : "Up to date",
    offline: id ? "Koneksi gagal. Noto akan mencoba lagi." : "Connection failed. Noto will retry.",
    invalid: id
      ? "Data tidak dapat disinkronkan. Periksa profil dan ukuran data."
      : "Check profile and data size. Sync failed.",
    conflict: id
      ? "Data berbeda. Sinkronisasi ditahan agar catatan tidak tertimpa."
      : "Different records. Sync paused to avoid overwriting changes.",
    unauthorized: id ? "Masuk kembali ke Google." : "Sign in to Google again.",
    revoked: id ? "Akses perangkat dicabut." : "Device access revoked.",
  }[status];
  const run = () =>
    void sync.run(true).then((changed) => {
      if (changed) reloadData();
    });
  const choose = (choice: "local" | "cloud") => {
    if (!review || !totals) return;
    const title =
      choice === "local"
        ? id
          ? "Pakai nominal perangkat ini?"
          : "Use this device’s amount?"
        : id
          ? "Pakai nominal cloud?"
          : "Use the cloud amount?";
    Alert.alert(
      title,
      id
        ? "Hanya nominal pilihanmu yang dihitung. Kedua koreksi tetap ada di riwayat. Perubahan transaksi lain akan digabungkan."
        : "Only the chosen amount will count. Both edits stay in history. Other transaction changes will be merged.",
      [
        { text: id ? "Batal" : "Cancel", style: "cancel" },
        {
          text: id ? "Konfirmasi" : "Confirm",
          onPress: () => {
            if (sync.resolve(review, choice)) {
              reloadData();
              run();
            }
          },
        },
      ],
    );
  };
  const confirm = (merge: boolean) =>
    Alert.alert(
      merge
        ? id
          ? "Gabungkan transaksi?"
          : "Merge entries?"
        : id
          ? "Aktifkan sinkronisasi?"
          : "Enable sync?",
      merge
        ? id
          ? "Koreksi dan pembatalan dari kedua perangkat akan digabungkan. Periksa kemungkinan transaksi ganda sebelum melanjutkan."
          : "Edits and reversals from both devices will be combined. Check for duplicate transactions before continuing."
        : id
          ? "Server uji Noto dapat membaca rekening, anggaran dan seluruh transaksi termasuk catatan, saham dan emas yang disinkronkan dua arah. PIN tetap lokal. Lampiran hanya ikut cadangan terenkripsi. Menonaktifkan sinkronisasi tidak menghapus salinan cloud."
          : "The Noto staging server can read accounts, budgets and all transactions synced both ways, including notes, stocks and gold. Your PIN stays local. Attachments travel only in encrypted backups. Turning sync off keeps the cloud copy.",
      [
        { text: id ? "Batal" : "Cancel", style: "cancel" },
        {
          text: id ? "Lanjutkan" : "Continue",
          onPress: () => {
            if (sync.snapshot() !== generation) return;
            if (merge) {
              if (!sync.merge()) return;
              reloadData();
            } else sync.enable(true);
            run();
          },
        },
      ],
    );
  return (
    <Card>
      <Line
        icon="refresh"
        label={id ? "Sinkronisasi perangkat" : "Device sync"}
        hint={
          checked
            ? (id ? "Diperiksa " : "Checked ") +
              new Date(checked).toLocaleString(id ? "id-ID" : "en-GB", {
                timeZone: "Asia/Jakarta",
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }) +
              " WIB"
            : undefined
        }
      />
      <Text
        style={[
          ui.body,
          {
            backgroundColor: status === "synced" ? iconTone.mint.surface : iconTone.amber.surface,
            color: status === "synced" ? iconTone.mint.ink : iconTone.amber.ink,
            padding: space.md,
            borderRadius: radius.key,
          },
        ]}
        accessibilityLiveRegion="polite"
      >
        {label}
      </Text>
      {status === "offline" && queued && (
        <Text style={ui.body}>
          {id
            ? "Catatan di perangkat ini tetap tersedia. Perubahan belum dikirim ke cloud."
            : "Local records remain available. Changes have not synced yet."}
        </Text>
      )}
      {enabled && (status === "pending" || status === "synced") && (
        <Text style={ui.body}>
          {queued
            ? id
              ? "Perubahan tersimpan di perangkat dan menunggu pengiriman."
              : "Changes are saved on this device and queued."
            : id
              ? "Saat Noto aktif, perubahan dikirim setelah disimpan. Pemeriksaan rutin setiap 5 menit."
              : "While Noto is active, saved changes are queued immediately. Routine checks run every 5 minutes."}
        </Text>
      )}
      {totals && <Line label={t.localEntries} value={String(totals.activity.rows.length)} />}
      {!enabled && status === "off" && (
        <Text style={ui.body}>
          {id
            ? "Aktifkan untuk menyelaraskan catatan antarperangkat. Cadangan terenkripsi diatur terpisah."
            : "Sync entries across devices. Encrypted backups are separate."}
        </Text>
      )}
      {counts && (
        <View
          style={{
            backgroundColor: iconTone.blue.surface,
            paddingHorizontal: space.md,
            borderRadius: radius.key,
          }}
        >
          <Line
            label={id ? "Perubahan di perangkat ini" : "Changes on this device"}
            value={String(counts.local)}
          />
          <Line
            label={id ? "Perubahan di cloud" : "Changes in cloud"}
            value={String(counts.cloud)}
          />
        </View>
      )}
      {review && totals && (
        <>
          <Text style={ui.label}>
            {id ? "Pilih nominal transaksi" : "Choose transaction amount"}
          </Text>
          <Text style={ui.body}>
            {t[review.kind]} · {displayDate(review.date, language)} · {review.account}
          </Text>
          {(["original", "local", "cloud"] as const).map((source) => (
            <View
              key={source}
              style={[ui.row, { flexWrap: "wrap", justifyContent: "space-between" }]}
            >
              <Text style={ui.body}>
                {source === "original"
                  ? id
                    ? "Sebelumnya"
                    : "Original"
                  : source === "local"
                    ? id
                      ? "Perangkat ini"
                      : "This device"
                    : "Cloud"}
              </Text>
              <ProtectedAmount visible currency={review.currency} minor={review[source]} />
            </View>
          ))}
          <Action
            title={id ? "Pakai nominal perangkat ini" : "Use this device’s amount"}
            run={() => choose("local")}
          />
          <Action
            title={id ? "Pakai nominal cloud" : "Use cloud amount"}
            run={() => choose("cloud")}
          />
        </>
      )}
      {status === "conflict" && !review && !canMerge && (
        <Text style={ui.body}>
          {id
            ? "Perubahan ini perlu diperiksa di kedua perangkat. Simpan cadangan lokal sebelum melanjutkan. Jangan hapus data aplikasi."
            : "Review the changes on both devices. Keep a local backup before continuing. Do not clear app data."}
        </Text>
      )}
      {canMerge && (
        <Action title={id ? "Gabungkan transaksi" : "Merge entries"} run={() => confirm(true)} />
      )}
      {enabled && status !== "working" && (
        <Action
          primary={!review && !canMerge}
          title={id ? "Sinkronkan sekarang" : "Sync now"}
          run={run}
        />
      )}
      <Action
        primary={!enabled}
        title={
          enabled
            ? id
              ? "Nonaktifkan sinkronisasi"
              : "Disable sync"
            : id
              ? "Aktifkan sinkronisasi"
              : "Enable sync"
        }
        run={() => (enabled ? sync.enable(false) : confirm(false))}
      />
    </Card>
  );
}
