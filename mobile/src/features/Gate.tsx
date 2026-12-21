import { useEffect, useState, type ReactNode } from "react";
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
  const { t, show, setCurrency } = useDemo();
  const [state, setState] = useState<State>({ view: "boot" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let disposed = false;
    let device: LocalAccess | undefined;
    let away = AppState.currentState === "background" || AppState.currentState === "inactive";
    function hide() {
      away = true;
      device?.lock();
      show(null);
      setState({ view: "away" });
    }
    function resume() {
      away = false;
      if (!device) return;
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
        if (disposed) return;
        device = connection;
        if (!away) resume();
      }
    }
    connect().catch(() => {
      if (!disposed) setState({ view: "failed" });
    });
    return () => {
      disposed = true;
      device?.lock();
      events.remove();
    };
  }, [retry, show]);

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
    device.lock();
    show(null);
    setState({ view: "home", device, profile, totals: null });
  }
  function exit(switching: boolean, reset = false) {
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
    refresh() {
      if (!totals) return;
      try {
        setState({ view: "home", device, profile, totals: device.summary() });
      } catch {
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
    wallet(command) {
      device.wallet(command);
      if (reload()) show(null);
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
