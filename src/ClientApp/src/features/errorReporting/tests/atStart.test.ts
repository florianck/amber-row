import { HttpResponse, http } from "msw";
import { afterEach, expect, test } from "vitest";
import { authApi } from "../../../apiClient/apiClient";
import { server } from "../../../testing/server";
import { startErrorReporting } from "../errorReporting";
import { errorReportingHandlers, errorReportingSettings } from "../errorReportingHandlers";

const requested: string[] = [];
server.events.on("request:start", ({ request }) => {
  requested.push(new URL(request.url).pathname);
});

afterEach(() => {
  requested.length = 0;
  document.head.querySelector('meta[name="error-reporting"]')?.remove();
});

function pause(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 50);
  });
}

test("settings built into the page are used without asking the API", async () => {
  const meta = document.createElement("meta");
  meta.name = "error-reporting";
  meta.content = JSON.stringify(errorReportingSettings({ dsn: null }));
  document.head.append(meta);

  await startErrorReporting();

  expect(requested).toEqual([]);
});

test("without built-in settings the API is asked only after the first answer", async () => {
  const release = new AbortController();
  const held = new Promise((resolve) => {
    release.signal.addEventListener("abort", resolve);
  });
  server.use(
    http.get("*/api/auth/me", async () => {
      await held;
      return HttpResponse.json({});
    }),
    errorReportingHandlers.settings(),
  );

  const started = startErrorReporting();
  const first = authApi.getMe();
  await pause();
  expect(requested).toEqual(["/api/auth/me"]);

  release.abort();
  await Promise.all([first, started]);
  expect(requested).toEqual(["/api/auth/me", "/api/error-reporting"]);
});
