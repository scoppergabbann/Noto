import * as N from "expo-notifications";
import { AndroidImportance, AndroidNotificationVisibility } from "expo-notifications";
import { inactivityPlan } from "./alerts";
import type { Delivery, LocalAlerts, IdleNotice } from "./alerts";

const channelId = "noto-private";
const prefix = "noto.local.";
const jumatPrefix = "noto.local.jumat.";
const privateText = {
  en: "Open Noto and enter your PIN to review.",
  id: "Buka Noto dan masukkan PIN untuk melihat pengingat.",
};
const jumatText = {
  en: "Blessed Friday — reminder for your weekly charity. No automatic transaction.",
  id: "Jumat Berkah — pengingat infak hari ini. Tidak ada transaksi otomatis.",
};

const idleText = {
  recording: {
    id: "Sudah 5 hari atau lebih tanpa catatan baru. Yuk, catat pemasukan atau pengeluaranmu.",
    en: "No new entries for at least 5 days. Take a moment to record income or expenses.",
  },
  syncing: {
    id: "Sudah 5 hari atau lebih tanpa sinkronisasi berhasil. Yuk, cek sinkronisasi di Profil.",
    en: "No successful sync for at least 5 days. Check sync in Profile.",
  },
  both: {
    id: "Yuk, catat pemasukan atau pengeluaranmu. Jangan lupa cek sinkronisasi di Profil juga.",
    en: "Time to record income or expenses and check sync in Profile.",
  },
};

async function update(
  plan: number[] | null,
  language: keyof typeof privateText,
  ask = false,
  jumatPlanTimes: number[] | null = null,
  idle: IdleNotice[] = [],
  lockedEntry = false,
): Promise<Delivery> {
  const scheduled = await N.getAllScheduledNotificationsAsync();
  // Quick Add cannot read the unlocked ledger. Only adjust existing idle notifications.
  const idleId = /^noto\.local\.(recording|syncing|both)\.(id|en)\.(\d+)$/;
  if (lockedEntry) {
    const pending = scheduled.map((item) => idleId.exec(item.identifier));
    const entry = pending.find((m) => m && m[1] !== "syncing");
    if (!entry) return "alertsOff";
    language = entry[2] === "id" ? "id" : "en";
    const syncDates = new Set(
      pending.filter((m) => m && m[1] !== "recording").map((m) => Number(m![3])),
    );
    const now = Date.now();
    idle = inactivityPlan(now, now);
    for (const notice of idle) if (syncDates.delete(notice.date)) notice.kind = "both";
    for (const date of syncDates) idle.push({ date, kind: "syncing" });
  }
  let status: Delivery = "alertsOff";
  let times = plan ?? [];
  let jumatTimes = jumatPlanTimes ?? [];
  const active = plan !== null || jumatPlanTimes !== null || idle.length > 0;
  if (active) {
    const channel = await N.setNotificationChannelAsync(channelId, {
      name: "Noto",
      importance: AndroidImportance.DEFAULT,
      lockscreenVisibility: AndroidNotificationVisibility.SECRET,
    });
    let permission = await N.getPermissionsAsync();
    if (ask && !permission.granted && permission.canAskAgain)
      permission = await N.requestPermissionsAsync();
    if (channel?.importance === AndroidImportance.NONE || !permission.granted) {
      status =
        channel?.importance === AndroidImportance.NONE ||
        !permission.canAskAgain ||
        permission.status === "denied"
          ? "alertsDenied"
          : "permissionNeeded";
      times = [];
      jumatTimes = [];
      idle = [];
    } else
      status = times.length || jumatTimes.length || idle.length ? "alertsReady" : "alertsEmpty";
  }
  const wanted = new Map<string, { date: number; body: string }>();
  for (const time of times) {
    wanted.set(prefix + language + "." + time, { date: time, body: privateText[language] });
  }
  for (const time of jumatTimes) {
    wanted.set(jumatPrefix + language + "." + time, { date: time, body: jumatText[language] });
  }
  for (const { date, kind } of idle) {
    wanted.set(prefix + kind + "." + language + "." + date, {
      date,
      body: idleText[kind][language],
    });
  }
  for (const item of scheduled) {
    if (!item.identifier.startsWith(prefix) || (lockedEntry && !idleId.test(item.identifier)))
      continue;
    if (!wanted.delete(item.identifier)) await N.cancelScheduledNotificationAsync(item.identifier);
  }
  for (const [identifier, { date, body }] of wanted) {
    if (date <= Date.now()) continue;
    await N.scheduleNotificationAsync({
      identifier,
      content: { title: "Noto", body, data: { screen: "reminders" } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date, channelId },
    });
  }
  return status;
}
export function createAlerts(): LocalAlerts {
  let queue: Promise<Delivery> = Promise.resolve("alertsOff");
  return {
    sync(times, language, ask = false, jumatTimes = null, idle) {
      queue = queue
        .then(() => update(times, language, ask, jumatTimes, idle))
        .catch(() => "alertsUnavailable" as const);
      return queue;
    },
    recordedWhileLocked() {
      queue = queue
        .then(() => update(null, "id", false, null, [], true))
        .catch(() => "alertsUnavailable" as const);
      return queue;
    },
    listen(open) {
      let last = "";
      function receive(response: N.NotificationResponse | null) {
        const id = response?.notification.request.identifier;
        if (!id?.startsWith(prefix) || last === id) return;
        last = id;
        if (id.startsWith(prefix + "recording.") || id.startsWith(prefix + "both."))
          open("chooser");
        else if (id.startsWith(prefix + "syncing.")) open("profile");
        else open();
        N.clearLastNotificationResponse();
      }
      const subscription = N.addNotificationResponseReceivedListener(receive);
      receive(N.getLastNotificationResponse());
      return () => subscription.remove();
    },
  };
}
