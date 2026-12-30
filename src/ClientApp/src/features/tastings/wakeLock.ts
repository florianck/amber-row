function release(lock: WakeLockSentinel | undefined): void {
  lock?.release().catch(() => null);
}

export function keepScreenAwake(guide: HTMLElement | null) {
  if (guide === null || !("wakeLock" in navigator)) {
    return;
  }
  let left = false;
  let held: WakeLockSentinel | undefined;
  const ask = async () => {
    if (document.visibilityState !== "visible") {
      return;
    }
    try {
      const granted = await navigator.wakeLock.request("screen");
      if (left) {
        release(granted);
      } else {
        release(held);
        held = granted;
      }
    } catch {
      held = undefined;
    }
  };
  const onVisibilityChange = () => void ask();
  document.addEventListener("visibilitychange", onVisibilityChange);
  void ask();
  return () => {
    left = true;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    release(held);
  };
}
