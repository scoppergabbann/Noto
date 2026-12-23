import * as N from "expo-notifications";
import { AndroidImportance, AndroidNotificationVisibility } from "expo-notifications";
import type { Delivery, LocalAlerts } from "./alerts";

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

async function update(
  plan: number[] | null,
  language: keyof typeof privateText,
  ask = false,
  jumatPlanTimes: number[] | null = null,
): Promise<Delivery> {
  const scheduled = await N.getAllScheduledNotificationsAsync();
  let status: Delivery = "alertsOff";
  let times = plan ?? [];
  let jumatTimes = jumatPlanTimes ?? [];
  const active = plan !== null || jumatPlanTimes !== null;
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
    } else status = times.length || jumatTimes.length ? "alertsReady" : "alertsEmpty";
  }
  const wanted = new Map<string, { date: number; body: string }>();
  for (const time of times) {
    wanted.set(prefix + language + "." + time, { date: time, body: privateText[language] });
  }
  for (const time of jumatTimes) {
    wanted.set(jumatPrefix + language + "." + time, { date: time, body: jumatText[language] });
  }
  for (const item of scheduled) {
    if (!item.identifier.startsWith(prefix)) continue;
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
    sync(times, language, ask = false, jumatTimes = null) {
      queue = queue
        .then(() => update(times, language, ask, jumatTimes))
        .catch(() => "alertsUnavailable" as const);
      return queue;
    },
    listen(open) {
      let last = "";
      function receive(response: N.NotificationResponse | null) {
        const id = response?.notification.request.identifier;
        if (!id?.startsWith(prefix) || last === id) return;
        last = id;
        open();
        N.clearLastNotificationResponse();
      }
      const subscription = N.addNotificationResponseReceivedListener(receive);
      receive(N.getLastNotificationResponse());
      return () => subscription.remove();
    },
  };
}
