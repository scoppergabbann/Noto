import type { BookSync } from "./sync";
import type { CloudVault } from "./cloudVault";

// The unlocked screen owns this timer. A new snapshot resets the short delay,
// so several writes can share one request. Manual sync is independent.
export function scheduleSync(
  sync: Pick<BookSync, "autoDelay" | "run" | "view" | "subscribe">,
  archive: Pick<CloudVault, "autoDelay" | "auto" | "view" | "subscribe"> | undefined,
  current: () => boolean,
  reload: () => void,
) {
  let disposed = false,
    running = false;
  let timer: ReturnType<typeof setTimeout>;
  function schedule(delay: number) {
    clearTimeout(timer);
    if (!disposed && Number.isFinite(delay)) timer = setTimeout(tick, Math.max(2000, delay));
  }
  async function tick() {
    if (disposed || !current() || running) return;
    running = true;
    try {
      if (sync.autoDelay() === 0 && (await sync.run()) && current()) reload();
      if (disposed || !current()) return;
      const status = sync.view().status;
      const canBackup = archive && (status === "synced" || status === "off") && archive.view().auto;
      if (canBackup && !archive.autoDelay()) await archive.auto();
      if (disposed || !current()) return;
      const backupDelay = canBackup ? archive.autoDelay() || 300000 : Infinity;
      schedule(Math.min(sync.autoDelay(), backupDelay));
    } catch {
      // A locked session or transient storage error must not create a tight retry loop.
      schedule(300000);
    } finally {
      running = false;
    }
  }
  const unsubscribe = sync.subscribe(() => {
    if (!running) schedule(2000);
  });
  const unsubscribeArchive = archive?.subscribe(() => {
    if (!running) schedule(2000);
  });
  schedule(2000);
  return () => {
    disposed = true;
    clearTimeout(timer);
    unsubscribe();
    unsubscribeArchive?.();
  };
}
