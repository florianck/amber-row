import { HttpResponse, http } from "msw";
import type { ErrorReportingSettings } from "../../apiClient/generated/data-contracts";

export const aDsn = "https://0123456789abcdef@o1.ingest.de.sentry.io/2";

export function errorReportingSettings(overrides: Partial<ErrorReportingSettings> = {}): ErrorReportingSettings {
  return { dsn: null, environment: "production", release: "3f2a9c1", ...overrides };
}

export const errorReportingHandlers = {
  settings: (settings: ErrorReportingSettings = errorReportingSettings()) =>
    http.get("*/api/error-reporting", () => HttpResponse.json(settings)),
  sentryIngest: (received: (envelope: string) => void) =>
    http.post("https://o1.ingest.de.sentry.io/api/2/envelope/", async ({ request }) => {
      received(await request.text());
      return HttpResponse.json({});
    }),
};
