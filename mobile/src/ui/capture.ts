import { useCallback, useEffect, useRef, useState } from "react";
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from "expo-screen-capture";

// The native flag belongs to the Activity. Keep writes ordered across session changes.
let queue = Promise.resolve();
export function protectScreen(allow = false) {
  const write = queue.then(() =>
    allow ? allowScreenCaptureAsync("noto") : preventScreenCaptureAsync("noto"),
  );
  queue = write.catch(() => {});
  return write;
}

const blocked = { enabled: false, pending: false, error: false };

export function useCapture(onFailure: () => void) {
  const [state, setState] = useState(blocked);
  const epoch = useRef(0);
  const requested = useRef(false);

  const reset = useCallback(() => {
    ++epoch.current;
    setState(blocked);
    if (!requested.current) return;
    requested.current = false;
    protectScreen().catch(onFailure);
  }, [onFailure]);

  useEffect(
    () => () => {
      ++epoch.current;
      if (requested.current) void protectScreen().catch(() => {});
    },
    [],
  );

  async function setAllowed(allow: boolean) {
    if (state.pending || requested.current === allow) return;
    const id = ++epoch.current;
    requested.current = allow;
    // Mirror the native thumb immediately. Only report success after Android responds.
    setState({ enabled: allow, pending: true, error: false });
    try {
      await protectScreen(allow);
      if (id === epoch.current) setState({ enabled: allow, pending: false, error: false });
    } catch {
      // A failed disable also needs protection if the session ended during the write.
      try {
        await protectScreen();
        if (id === epoch.current) {
          requested.current = false;
          setState({ ...blocked, error: true });
        }
      } catch {
        onFailure();
      }
    }
  }

  return { ...state, setAllowed, reset };
}
