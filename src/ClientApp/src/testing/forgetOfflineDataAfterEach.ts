import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { offlineCache } from "../state/offlineCache";

export function forgetOfflineDataAfterEach(): void {
  afterEach(async () => {
    // A client still on screen would write its data again.
    cleanup();
    await offlineCache.forget();
  });
}
