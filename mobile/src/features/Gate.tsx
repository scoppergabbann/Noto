import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useCapture, protectScreen } from "../ui/capture";
import { ActivityIndicator, AppState, Text, View } from "react-native";
import type { LocalAccess, Profile } from "../data/access";
import { AccessContext, type Access } from "../ui/access";
import { Button } from "../ui/components";
import { useDemo } from "../ui/session";
import { color, space, ui } from "../ui/theme";
import { Welcome } from "./Welcome";

type State =
  | { view: "boot" | "failed" | "away" | "readError" }
  | { view: "welcome"; device: LocalAccess; switching: boolean; existing: Profile[] }
  | { view: "home"; device: LocalAccess; profile: Profile; totals: Access["totals"] };

export function Gate({ children }: { children: ReactNode }) {
  const { t, show, setCurrency, panel } = useDemo();
  const [state, setState] = useState<State>({ view: "boot" });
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
    let device: LocalAccess | undefined;
    let away = AppState.currentState === "background" || AppState.currentState === "inactive";
    function hide() {
      away = true;
      blockCapture();
      device?.lock();
      show(null);
      setState({ view: "away" });
    }
    function resume() {
      away = false;
      if (!device || !deviceRef.current) return;
      device.lock();
      show(null);
      try {
        const profile = device.active();
        setState(
          profile
            ? { view: "home", device, profile, totals: null }
            : { view: "welcome", device, switching: false, existing: device.existing() },
        );
      } catch {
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
        if (!away) resume();
      }
    }
    connect().catch(() => {
      if (!disposed) setState({ view: "failed" });
    });
    return () => {
      disposed = true;
      deviceRef.current = null;
      device?.lock();
      events.remove();
    };
  }, [retry, show, blockCapture]);

  // Foreground transitions re-lock the profile. Check the cache only after unlocking.
  const unlocked = state.view === "home" && state.totals ? state.device : null;
  useEffect(() => {
    if (unlocked)
      void unlocked.refreshPrices().catch(() => {
        /* Price failures must not prevent offline bookkeeping. */
      });
  }, [unlocked]);

  if (!__DEV__ || state.view === "failed" || state.view === "readError")
    return (
      <View style={[ui.grow, ui.center, { padding: space.page }]}>
        <Text style={ui.body}>{state.view === "readError" ? t.refreshFailed : t.unavailable}</Text>
        {__DEV__ && (
          <Button
            onPress={() => {
              setState({ view: "boot" });
              setRetry((r) => r + 1);
            }}
          >
            <Text style={ui.link}>{t.retryDb}</Text>
          </Button>
        )}
      </View>
    );
  if (state.view !== "home" && state.view !== "welcome")
    return (
      <View style={[ui.grow, ui.center, { backgroundColor: color.ivory }]}>
        {state.view === "boot" && <ActivityIndicator color={color.coffee} />}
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
        ready={(profile, created) => {
          setState({ view: "home", device, profile, totals: created ? device.summary() : null });
          show(created ? null : "privacy");
        }}
      />
    );
  const { profile, totals } = state;
  function lock() {
    blockCapture();
    device.lock();
    show(null);
    setState({ view: "home", device, profile, totals: null });
  }
  function exit(switching: boolean, reset = false) {
    blockCapture();
    try {
      if (reset) device.resetDemo();
      else device.logout();
      show(null);
      setCurrency("IDR");
      setState({ view: "welcome", device, switching, existing: device.existing() });
    } catch {
      fail();
    }
  }
  const access: Access = {
    capture,
    refreshPrices: (force, feed) => device.refreshPrices(force, feed),
    marketState: () => device.marketState(),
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
      void device.refreshPrices(true).catch(() => {});
      try {
        setState({ view: "home", device, profile, totals: device.summary() });
      } catch {
        blockCapture();
        device.lock();
        show(null);
        setState({ view: "readError" });
      }
    },
    profile,
    totals,
    lock,
    exit,
    reset: () => exit(false, true),
    unlock(pin) {
      try {
        if (!device.unlock(pin)) return false;
        setState({ view: "home", device, profile, totals: device.summary() });
        show(null);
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
    gold(entry) {
      device.gold(entry);
      if (reload())
        show(
          entry.action === "sell" || entry.action === "buy"
            ? { gold: "detail", id: entry.action === "buy" ? entry.id : entry.reference }
            : { gold: "overview" },
        );
    },
    stock(entry) {
      device.stock(entry);
      if (reload()) show({ stock: "detail", currency: entry.currency, ticker: entry.ticker });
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
  return <AccessContext.Provider value={access}>{children}</AccessContext.Provider>;
}
