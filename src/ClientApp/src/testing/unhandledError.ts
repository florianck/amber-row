function expected(): void {
  // Vitest fails a test on a window error event nobody listens to; this one is the behaviour under test.
}

export function throwUnhandledError(message: string): void {
  globalThis.addEventListener("error", expected, { once: true });
  globalThis.dispatchEvent(new ErrorEvent("error", { error: new Error(message), message }));
}
