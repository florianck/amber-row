import { HttpResponse, http } from "msw";
import { beforeAll, expect, test } from "vitest";
import { statusApi } from "../../../apiClient/apiClient";
import { server } from "../../../testing/server";
import { throwUnhandledError } from "../../../testing/unhandledError";
import { reportCaughtError, startErrorReporting } from "../errorReporting";
import { aDsn, errorReportingHandlers, errorReportingSettings } from "../errorReportingHandlers";

beforeAll(async () => {
  server.use(http.get("*/api/status", () => HttpResponse.json({})));
  await statusApi.getStatus();
});

const invitationToken = "invitation-token-c2VjcmV0LXRva2Vu";
const password = "Correct-Horse-Battery-Staple-7";
const sessionCookie = "session-cookie-value-8d1f";

function sentEvent(): Promise<{ envelope: string; event: Record<string, unknown> }> {
  return new Promise((resolve) => {
    server.use(
      errorReportingHandlers.sentryIngest((envelope) => {
        const [, itemHeader, payload] = envelope.split("\n");
        if (itemHeader !== undefined && payload !== undefined && itemHeader.includes('"type":"event"')) {
          const event: unknown = JSON.parse(payload);
          if (typeof event === "object" && event !== null) {
            resolve({ envelope, event: { ...event } });
          }
        }
      }),
    );
  });
}

test("with a DSN an unhandled error reaches Sentry with environment and release, but no personal data", async () => {
  server.use(
    errorReportingHandlers.settings(errorReportingSettings({ dsn: aDsn, environment: "preview", release: "0123abc" })),
  );
  const sent = sentEvent();

  await startErrorReporting();
  globalThis.history.pushState({}, "", `/sign-up?invitation=${invitationToken}#${invitationToken}`);
  document.cookie = `session=${sessionCookie}`;
  server.use(http.post("*/api/auth/register", () => HttpResponse.json({}, { status: 500 })));
  await fetch("/api/auth/register", { method: "POST", body: JSON.stringify({ password }) });
  throwUnhandledError("Unhandled in the PWA.");
  const { envelope, event } = await sent;

  expect(event).toMatchObject({
    environment: "preview",
    release: "0123abc",
    request: { url: new URL("/sign-up", globalThis.location.origin).href },
    sdk: { settings: { infer_ip: "never" } },
  });
  expect(JSON.stringify(event["exception"])).toContain("Unhandled in the PWA.");
  expect(event).not.toHaveProperty("user.ip_address");
  expect(event).not.toHaveProperty("request.headers");
  for (const secret of [invitationToken, password, sessionCookie]) {
    expect(envelope).not.toContain(secret);
  }
});

test("an error a route caught is reported too", async () => {
  server.use(errorReportingHandlers.settings(errorReportingSettings({ dsn: aDsn })));
  await startErrorReporting();
  const sent = sentEvent();

  reportCaughtError(new Error("Caught by a route."));
  const { event } = await sent;

  expect(JSON.stringify(event["exception"])).toContain("Caught by a route.");
});
