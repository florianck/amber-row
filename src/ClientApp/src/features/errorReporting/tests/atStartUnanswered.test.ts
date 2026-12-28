import { expect, test, vi } from "vitest";
import { server } from "../../../testing/server";
import { startErrorReporting } from "../errorReporting";
import { errorReportingHandlers } from "../errorReportingHandlers";

test("when nothing has been answered in time, the API is asked anyway", async () => {
  const requested: string[] = [];
  server.events.on("request:start", ({ request }) => {
    requested.push(new URL(request.url).pathname);
  });
  server.use(errorReportingHandlers.settings());
  vi.useFakeTimers();

  const started = startErrorReporting();
  await vi.advanceTimersByTimeAsync(9999);
  expect(requested).toEqual([]);

  await vi.advanceTimersByTimeAsync(1);
  vi.useRealTimers();
  await started;
  expect(requested).toEqual(["/api/error-reporting"]);
});
