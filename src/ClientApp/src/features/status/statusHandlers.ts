import { HttpResponse, http } from "msw";
import type { StatusReport } from "../../apiClient/generated/data-contracts";

export function aStatusReport(overrides: Partial<StatusReport> = {}): StatusReport {
  return { version: "1.4.0+3f2a9c1", schema: "20261129212639_InitialSchema", ...overrides };
}

export const statusHandlers = {
  current: (report: StatusReport = aStatusReport()) => http.get("*/api/status", () => HttpResponse.json(report)),
  fails: (status: number) => http.get("*/api/status", () => new HttpResponse(null, { status })),
};
