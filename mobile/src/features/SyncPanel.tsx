import { useEffect, useRef, useSyncExternalStore } from "react";
import { Alert, Text } from "react-native";
import type { CloudAccount } from "../data/cloudAccount";
import type { BookSync } from "../data/sync";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { ui } from "../ui/theme";
import { Action } from "./WalletParts";

export function AutoSync({ account, sync }: { account: CloudAccount; sync: BookSync }) {
  useSyncExternalStore(account.subscribe, account.snapshot);
  const subject = account.subject();
  const { totals, reloadData } = useAccess();
  const { panel } = useDemo();
  const reload = useRef(reloadData);
  useEffect(() => {
    reload.current = reloadData;
  }, [reloadData]);
  useEffect(() => () => sync.stop(), [sync, subject]);
  useEffect(() => {
    if (!subject || (panel && panel !== "profile")) return;
    const tick = () =>
      void sync.run().then((changed) => {
        if (changed && account.subject() === subject) reload.current();
      });
    const initial = setTimeout(tick, 2000);
    const timer = setInterval(tick, 60000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [account, sync, subject, totals, panel]);
  return null;
}

export function SyncPanel({ sync }: { sync: BookSync }) {
  useSyncExternalStore(sync.subscribe, sync.snapshot);
  const { language } = useDemo();
  const { reloadData } = useAccess();
  const id = language === "id";
  const { status, enabled, checked, canMerge } = sync.view();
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
          ? "Semua transaksi dengan ID berbeda akan dipertahankan. Periksa kemungkinan transaksi ganda sebelum melanjutkan."
          : "All entries with different IDs will be kept. Check for duplicate transactions before continuing."
        : id
          ? "Rekening, anggaran dan seluruh riwayat transaksi termasuk saham dan emas akan dikirim ke Noto staging dan diunduh ke profil ini. PIN dan lampiran tetap lokal. Menonaktifkan sinkronisasi tidak menghapus salinan cloud."
          : "Accounts, budgets and transaction history including stocks and gold will sync both ways with Noto staging. PIN and attachments stay local. Turning sync off keeps the cloud copy.",
      [
        { text: id ? "Batal" : "Cancel", style: "cancel" },
        {
          text: id ? "Lanjutkan" : "Continue",
          onPress: () => {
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
    <>
      <Text style={ui.label}>{id ? "Sinkronisasi perangkat" : "Device sync"}</Text>
      <Text style={ui.body} accessibilityLiveRegion="polite">
        {label}
      </Text>
      {!!checked && (
        <Text style={ui.body}>
          {id ? "Terakhir diperiksa " : "Last checked "}
          {new Date(checked).toLocaleString(id ? "id-ID" : "en-US")}
        </Text>
      )}
      {canMerge && (
        <Action title={id ? "Gabungkan transaksi" : "Merge entries"} run={() => confirm(true)} />
      )}
      {enabled && status !== "working" && (
        <Action title={id ? "Sinkronkan sekarang" : "Sync now"} run={run} />
      )}
      <Action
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
    </>
  );
}
