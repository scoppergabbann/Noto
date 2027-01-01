import { portfolioEnabled } from "../data/portfolio";
import {Resume, ResumeContext} from "../ui/resume";
import { useLayoutEffect, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useCapture, protectScreen } from "../ui/capture";
import { ActivityIndicator, AppState, Text, View } from "react-native";
import type { LocalAccess, Profile } from "../data/access";
import { AccessContext, type Access } from "../ui/access";
import { Button,Card } from "../ui/components";
import { useDemo, type Panel } from "../ui/session";
import { AutoSync } from "./SyncPanel";
import { color, space, ui } from "../ui/theme";
import { inactivityPlan, lastRecording, type AlertTarget, reminderPlan, jumatPlan, type Delivery } from "../data/alerts";
import { inactivityDefaults } from "../data/routines";
import { quickAction } from "../data/receipts";
import { Splash } from "./Splash";
import { Welcome } from "./Welcome";

type State =
  | { view: "boot" | "failed" | "away" | "readError" }
  | { view: "welcome"; device: LocalAccess; switching: boolean; existing: Profile[] }
  | { view: "home"; device: LocalAccess; profile: Profile; totals: Access["totals"] };

function returnPanel(device: LocalAccess, reminder: AlertTarget | false, login = false): Panel | null {
  // The native scanner may still be processing when Android reports "active".
  const scan = device.receipts.ready ? device.receipts.take() : undefined;
  if (scan) return { scan };
  if (reminder) return reminder;
  const selected = device.selected();
  if (selected) return selected.goldId ? { bullion: selected.goldId } : "files";
  return login || device.choosingGoogle ? "profile" : null;
}

export function Gate({ children }: { children: ReactNode }) {
  const { t, show, setCurrency, setLanguage, panel, language, reducedMotion } = useDemo();
  const [resumeUI,setResumeUI]=useState(()=>new Resume());
  const currentUI=useRef({resumeUI,panel});
  useLayoutEffect(()=>{currentUI.current={resumeUI,panel}},[resumeUI,panel]);
  const recover=useCallback((device:LocalAccess,priority:Panel|null)=>{
    const next=new Resume();
    try {
      const raw=device.takeResume();
      if(raw && !priority) next.load(raw);
    } catch { /* A damaged UI snapshot must not block access to the ledger. */ }
    setResumeUI(next);
    return priority ?? next.panel;
  },[]);
  const foreground = useRef(false);
  const pendingReminder = useRef<AlertTarget | false>(false);
  const startGoogle = useRef(false);
  const [delivery, setDelivery] = useState<Delivery>("alertsOff");
  const [state, setState] = useState<State>({ view: "boot" });
  const [maskOverride, setMaskOverride] = useState<boolean>();
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  const [retry, setRetry] = useState(0);
  const deviceRef = useRef<LocalAccess | null>(null);
  const captureFailed = useCallback(() => {
    deviceRef.current?.lock();
    deviceRef.current = null;
    show(null);
    setState({ view: "failed" });
  }, [show]);
  const { reset: blockCapture, ...capture } = useCapture(captureFailed);
  useEffect(() => {
    let disposed = false;
    let stopQuick: (() => void) | undefined;
    let unsubscribe: (() => void) | undefined;
    let device: LocalAccess | undefined;
    let away = AppState.currentState === "background" || AppState.currentState === "inactive";
    function hide() {
      setMaskOverride(current => current || undefined);
      startGoogle.current = false;
      if (!away && device?.receipts.ready) device.receipts.clear();
      if(!away && device?.sessionOpen) {
        try { device.saveResume(currentUI.current.resumeUI.snapshot(currentUI.current.panel)); }
        catch { /* Always revoke access even when local storage is full. */ }
      }
      setResumeUI(new Resume());
      away = true;
      foreground.current = false;
      blockCapture();
      device?.suspend();
      show(null);
      setState({ view: "away" });
    }
    function resume(returning = true) {
      away = false;
      foreground.current = true;
      if (!device || !deviceRef.current) return;
      show(null);
      try {
        if (!returning) device.lock();
        const profile = device.active();
        const totals = profile && returning && device.resumeSession() ? device.summary() : null;
        const action = quickAction(device.tools?.takeQuick());
        if (action) {
          device.receipts.clear();
          device.discard();
          pendingReminder.current = false;
          if (profile) show(totals ? recover(device,action) : action);
        } else if (totals) {
          show(recover(device,returnPanel(device, pendingReminder.current)));
          pendingReminder.current = false;
        } else if (
          profile &&
          (pendingReminder.current || device.receipts.ready || device.choosingGoogle)
        )
          show("privacy");
        setState(
          profile
            ? { view: "home", device, profile, totals }
            : { view: "welcome", device, switching: false, existing: device.existing() },
        );
      } catch {
        device.lock();
        setState({ view: "failed" });
      }
    }
    const events = AppState.addEventListener("change", (s) => {
      if (s !== "active") hide();
      else if (away) resume();
    });
    // Android also emits window blur when our own PIN modal opens.
    // Only lifecycle transitions revoke the session.
    async function connect() {
      if (__DEV__) {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- exclude the synthetic database from release builds
        const { localDevice }: typeof import("../data/native") = require("../data/native");
        const connection = await localDevice();
        await protectScreen();
        if (disposed) return;
        device = connection;
        deviceRef.current = connection;
        stopQuick = connection.tools?.listen(() => {
          if (disposed || away) return;
          blockCapture();
          connection.suspend();
          resume();
        });
        if (!away) resume(false);
        try {
          unsubscribe = connection.alerts?.listen((target) => {
            if (disposed) return;
            pendingReminder.current = target ?? "reminders";
            blockCapture();
            connection.suspend();
            if (!away) resume();
          });
        } catch {
          setDelivery("alertsUnavailable");
        }
      }
    }
    connect().catch(() => {
      if (!disposed) setState({ view: "failed" });
    });
    return () => {
      disposed = true;
      deviceRef.current = null;
      device?.lock();
      foreground.current = false;
      stopQuick?.();
      device?.receipts.clear();
      unsubscribe?.();
      events.remove();
    };
  }, [retry, show, blockCapture,recover]);

  const [priceVersion, bumpPrices] = useState(0);
  useEffect(() => {
    if (panel !== "privacy") startGoogle.current = false;
  }, [panel]);
  const idxOpen = panel === "idx";
  const bullionOpen = !!panel && typeof panel === "object" && "bullion" in panel;
  const pricesOpen = idxOpen || bullionOpen;
  // Background work stops while away, even during a recent PIN session.
  const unlocked = state.view === "home" && state.totals ? state.device : null;
  useEffect(() => {
    if (!unlocked || (!pricesOpen && !portfolioEnabled())) return;
    const unsubscribe = unlocked.listenPrices(() => {
      if (!foreground.current || deviceRef.current !== unlocked) return;
      const totals = unlocked.summary();
      setState((old) =>
        old.view === "home" && old.device === unlocked && old.totals ? { ...old, totals } : old,
      );
    });
    if (pricesOpen && !unlocked.onlinePrices()) return unsubscribe;
    const refresh = () => {
      if (!foreground.current) return;
      void unlocked
        .refreshPrices(idxOpen, idxOpen ? "IDX" : bullionOpen ? "gold" : undefined)
        .catch(() => {
          /* Price failures must not prevent offline bookkeeping. */
        });
    };
    refresh();
    const timer = setInterval(refresh, (idxOpen ? 5 : 15) * 60 * 1000);
    return () => {
      clearInterval(timer);
      unsubscribe();
      if (pricesOpen) unlocked.stopPrices();
    };
  }, [unlocked, idxOpen, bullionOpen, pricesOpen, priceVersion]);

  const summary = state.view === "home" ? state.totals : null;
  const syncAlerts = useCallback(
    async (ask = false): Promise<Delivery> => {
      if (!summary || !unlocked) return "alertsOff";
      if (!unlocked.alerts) return "alertsUnavailable";
      const { book, reminders } = summary.activity;
      try {
        const times = reminders.enabled.length
          ? reminderPlan(book, summary.day, reminders, summary.reviewedAt)
          : null;
        const jumatTimes = reminders.jumatBerkah?.enabled
          ? jumatPlan(reminders, summary.reviewedAt)
          : null;
        if (unlocked.active() !== "demo") {
          const prefs = reminders.inactivity ?? inactivityDefaults;
          const remote = unlocked.sync()?.view();
          if (!remote?.enabled) unlocked.inactivityStart("syncing", true);
          const recording = prefs.recording
            ? lastRecording(summary.activity.history) || unlocked.inactivityStart("recording")
            : undefined;
          const syncing = prefs.syncing && remote?.enabled
            ? remote.checked || unlocked.inactivityStart("syncing")
            : undefined;
          if (recording !== undefined || syncing !== undefined)
            return await unlocked.alerts.sync(times, language, ask, jumatTimes,
              inactivityPlan(Date.now(), recording, syncing));
        }
        return await unlocked.alerts.sync(times, language, ask, jumatTimes);
      } catch {
        return "alertsUnavailable";
      }
    },
    [language, summary, unlocked],
  );
  useEffect(() => {
    let current = true;
    if (!unlocked) return;
    const remote = unlocked.sync();
    function refresh() {
      if (!unlocked?.sessionOpen) return;
      void syncAlerts().then((status) => {
        if (current) setDelivery(status);
      });
    }
    refresh();
    const unsubscribe = remote?.subscribe(refresh);
    const accountChanged = unlocked.google()?.subscribe(refresh);
    return () => {
      current = false;
      unsubscribe?.();
      accountChanged?.();
    };
  }, [syncAlerts, unlocked]);

  if (!splashDone) {
    return <Splash reducedMotion={reducedMotion} onFinish={finishSplash} />;
  }
  if (!__DEV__ || state.view === "failed" || state.view === "readError")
    return (
      <View style={[ui.grow, ui.center, { padding: space.page }]}>
        <Card><Text accessibilityRole="alert" style={ui.body}>{state.view === "readError" ? t.refreshFailed : t.unavailable}</Text>
        {__DEV__ && (
          <Button
            onPress={() => {
              setState({ view: "boot" });
              setRetry((r) => r + 1);
            }}
          >
            <Text style={ui.link}>{t.retryDb}</Text>
          </Button>
        )}</Card>
      </View>
    );
  if (state.view !== "home" && state.view !== "welcome")
    return (
      <View style={[ui.grow, ui.center, { backgroundColor: color.ivory }]}>
        {state.view === "boot" && <View style={{width:"90%", maxWidth:540,gap:space.lg}} accessible accessibilityState={{busy:true}} accessibilityLabel="Noto"><ActivityIndicator color={color.coffee}/>{[148,94,94].map((height,i)=><View key={i} style={{height,borderRadius:22,backgroundColor:color.line}}/>)}</View>}
      </View>
    );
  const { device } = state;
  function fail() {
    blockCapture();
    device.lock();
    show(null);
    setState({ view: "failed" });
  }
  if (state.view === "welcome")
    return (
      <Welcome
        device={device}
        switching={state.switching}
        existing={state.existing}
        fail={fail}
        ready={(profile, created, google = false) => {
          if (created) device.preferences({ language });
          setState({ view: "home", device, profile, totals: created ? device.summary() : null });
          startGoogle.current = google && !created;
          show(created ? (google ? "profile" : null) : "privacy");
          if (google && created) void device.google()?.login(device.googleSetup);
        }}
      />
    );
  const { profile, totals } = state;
  function lock() {
    setMaskOverride(current => current || undefined);
    setResumeUI(new Resume());
    blockCapture();
    device.lock();
    show(null);
    setState({ view: "home", device, profile, totals: null });
  }
  function exit(switching: boolean, resetPin?: string) {
    setMaskOverride(undefined);
    setResumeUI(new Resume());
    startGoogle.current = false;
    blockCapture();
    try {
      pendingReminder.current = false;
      if (resetPin !== undefined) device.resetDemo(resetPin);
      else device.logout();
      show(null);
      setCurrency("IDR");
      setState({ view: "welcome", device, switching, existing: device.existing() });
      return true;
    } catch (error) {
      if (resetPin !== undefined && error instanceof Error && error.message === "Demo only")
        return false;
      fail();
      return false;
    }
  }
  const access: Access = {
    balancesHidden: !!totals && (maskOverride ?? !!totals.settings.maskBalances),
    setBalancesHidden: setMaskOverride,
    scan:
      device.tools && totals && !capture.enabled && !capture.pending
        ? (source) => {
            const tools = device.tools;
            if (!tools || deviceRef.current !== device || !foreground.current) return;
            device.discard();
            show(null);
            void device.receipts.start(tools, source, totals.settings.currency).then((ready) => {
              if (!ready || deviceRef.current !== device || !foreground.current) return;
              if (!device.sessionOpen) show("privacy");
              else {
                const scan = device.receipts.take();
                if (scan) show({ scan });
              }
            });
          }
        : undefined,
    routine(command) {
      if (!totals) return;
      device.routine(command);
      reload();
    },
    delivery,
    enableDelivery() {
      if (totals) void syncAlerts(true).then(setDelivery);
    },
    capture,
    refreshPrices: (force, feed) => device.refreshPrices(force, feed),
    marketState: () => device.marketState(),
    onlinePrices: () => device.onlinePrices(),
    setOnlinePrices: (value) => {
      device.setOnlinePrices(value);
      if (pricesOpen) bumpPrices((n) => n + 1);
    },
    applyPrice(price) {
      device.applyPrice(price);
      reload();
    },
    setRate(date, rate) {
      device.setRate(date, rate);
      reload();
    },
    refresh() {
      if (!totals) return;
      if (portfolioEnabled()) void device.refreshPrices(true).catch(() => {});
      try {
        setState({ view: "home", device, profile, totals: device.reconcile() });
      } catch {
        blockCapture();
        device.lock();
        show(null);
        setState({ view: "readError" });
      }
    },
    profile,
    totals,
    google: totals ? device.google() : undefined,
    sync: totals ? device.sync() : undefined,
    archive: totals ? device.archive() : undefined,
    lock,
    exit,
    reset: (pin) => exit(false, pin),
    preferences(update) {
      device.preferences(update);
      if (update.maskBalances !== undefined) setMaskOverride(undefined);
      if (update.language) setLanguage(update.language);
      if (update.currency) setCurrency(update.currency);
      reload();
    },
    files: {
      backup: (pin) => device.backup(pin),
      backupStatus: () => device.backupStatus(),
      previewRestore: (bytes, key) => device.previewRestore(bytes, key),
      restore: (pin, token) => device.restore(pin, token),
      report: (pin, c) => device.report(pin, c),
      previewImport: (grid, map) => device.previewImport(grid, map),
      importRows: (pin, grid, map, token) => device.importRows(pin, grid, map, token),
      attach: (pin, id, bytes) => device.attach(pin, id, bytes),
      attachment: (id) => device.attachment(id),
      fileReceiver: () => {
        const receive = device.fileReceiver();
        return (file) => {
          receive(file);
          if (device.sessionOpen && deviceRef.current === device && foreground.current) {
            show(file.goldId ? { bullion: file.goldId } : "files");
          }
        };
      },
      selected: () => device.selected(),
      discard: () => device.discard(),
    },
    reloadData() {
      const next = device.summary();
      setLanguage(next.settings.language);
      setCurrency(next.settings.currency);
      setState({ view: "home", device, profile, totals: next });
    },
    unlock(pin) {
      try {
        if (!device.unlock(pin)) return false;
        const next = device.reconcile();
        setLanguage(next.settings.language);
        setCurrency(next.settings.currency);
        setState({ view: "home", device, profile, totals: next });
        const login = startGoogle.current && panel === "privacy";
        startGoogle.current = false;
        if (login) void device.google()?.login();
        show(recover(device,returnPanel(device, pendingReminder.current, login)));
        pendingReminder.current = false;
        return true;
      } catch {
        fail();
        return false;
      }
    },
    wait() {
      try {
        return device.waitSeconds();
      } catch {
        return 0;
      }
    },
    accounts: (currency) => device.accounts(currency),
    newId: () => device.newId(),
    today: () => device.today(),
    remove(target) {
      const version = device.remove(target);
      if (reload()) show({ action: "deleted", id: target.id, version });
    },
    undo(target) {
      device.undo(target);
      if (reload()) show(null);
    },
    shortcut(kind, id, enabled) {
      device.shortcut(kind, id, enabled);
      reload();
    },
    savedMonth: (month, currency) => device.savedMonth(month, currency),
    saveMonth: (month, currency) => device.saveMonth(month, currency),
    wallet(command) {
      device.wallet(command);
      if (reload())
        show(
          panel &&
            typeof panel === "object" &&
            "wallet" in panel &&
            panel.broker &&
            command.action === "open" &&
            command.type === "rdn"
            ? { stock: "overview", currency: command.currency }
            : null,
        );
    },
    goldRecord(id, record) {
      device.goldRecord(id, record);
      reload();
    },
    gold(entry, certificate) {
      device.gold(entry, certificate);
      if (reload() && !bullionOpen)
        show(
          entry.action === "sell" || entry.action === "buy" || entry.action === "opening"
            ? { gold: "detail", id: entry.action === "sell" ? entry.reference : entry.id }
            : { gold: "overview" },
        );
    },
    stock(entry) {
      device.stock(entry);
      if (reload() && !idxOpen)
        show({ stock: "detail", currency: entry.currency, ticker: entry.ticker });
    },
    credit(entry) {
      device.credit(entry);
      if (reload())
        show({
          credit: "detail",
          id: entry.kind === "purchase" ? entry.id : entry.reference,
          currency: entry.currency,
        });
    },
    save(input, edit) {
      device.save(input, edit);
      if (!totals && profile !== "demo" && (input.kind === "income" || input.kind === "expense"))
        void device.alerts?.recordedWhileLocked?.();
      if (reload()) show("saved");
    },
  };
  function reload() {
    if (totals) {
      try {
        setState({ view: "home", device, profile, totals: device.summary() });
      } catch {
        fail();
        return false;
      }
    }
    return true;
  }
  return (
    <AccessContext.Provider value={access}>
      {access.google && access.sync && <AutoSync account={access.google} sync={access.sync} />}
      <ResumeContext.Provider value={totals?resumeUI:null}>{children}</ResumeContext.Provider>
    </AccessContext.Provider>
  );
}
