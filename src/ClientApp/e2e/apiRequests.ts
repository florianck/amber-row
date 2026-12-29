import type { Locator, Page, Request } from "@playwright/test";
import { expect } from "./test";

// Long enough for a request a tap or an answer sets off to be sent.
const quiet = 700;

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

const isApi = (request: Request) => new URL(request.url()).pathname.startsWith("/api/");

export function recordTheApi(page: Page) {
  const asked: string[] = [];
  let running = 0;
  let lastChange = Date.now();
  const note = (change: number) => (request: Request) => {
    if (isApi(request)) {
      running += change;
      lastChange = Date.now();
    }
  };
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (isApi(request) && pathname !== "/api/error-reporting") {
      asked.push(`${request.method()} ${pathname}`);
    }
  });
  page.on("request", note(1));
  page.on("requestfinished", note(-1));
  page.on("requestfailed", note(-1));
  const settled = async () => {
    await pause(quiet);
    await expect.poll(() => running === 0 && Date.now() - lastChange >= quiet).toBe(true);
  };
  let counted = 0;
  return {
    step: async (): Promise<string[]> => {
      await settled();
      const step = asked.slice(counted);
      counted = asked.length;
      return step;
    },
    all: () => asked,
    // The finger rests on the control before it lifts, so the preload has its answer when the click arrives.
    tap: async (control: Locator) => {
      await control.dispatchEvent("touchstart");
      await settled();
      await control.tap();
    },
  };
}
