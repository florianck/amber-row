import { getClient } from "@sentry/browser";
import { HttpResponse, http } from "msw";
import { beforeAll, expect, test } from "vitest";
import { statusApi } from "../../../apiClient/apiClient";
import { server } from "../../../testing/server";
import { throwUnhandledError } from "../../../testing/unhandledError";
import { startErrorReporting } from "../errorReporting";
import { errorReportingHandlers, errorReportingSettings } from "../errorReportingHandlers";

beforeAll(async () => {
  server.use(http.get("*/api/status", () => HttpResponse.json({})));
  await statusApi.getStatus();
});

test("without a DSN nothing is started and nothing is sent", async () => {
  const requested: string[] = [];
  server.events.on("request:start", ({ request }) => {
    requested.push(request.url);
  });
  server.use(errorReportingHandlers.settings(errorReportingSettings({ dsn: null })));

  await startErrorReporting();
  throwUnhandledError("Unhandled in the PWA.");
  await new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

  expect(getClient()).toBeUndefined();
  expect(requested).toEqual([new URL("/api/error-reporting", globalThis.location.origin).href]);
});

test("when its settings cannot be loaded, error reporting stays off", async () => {
  server.use(http.get("*/api/error-reporting", () => HttpResponse.json({}, { status: 503 })));

  await startErrorReporting();

  expect(getClient()).toBeUndefined();
});
