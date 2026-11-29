import { errorReportingApi } from "../../apiClient/apiClient";

export async function startErrorReporting(): Promise<void> {
  const settings = await errorReportingApi.getErrorReporting().then(
    (response) => response.data,
    () => null,
  );
  if (settings === null || settings.dsn === null) {
    return;
  }
  const { init } = await import("@sentry/browser");
  init({
    dsn: settings.dsn,
    environment: settings.environment,
    release: settings.release,
    dataCollection: {
      userInfo: false,
      httpHeaders: false,
      urlQueryParams: false,
    },
  });
}

async function capture(error: unknown): Promise<void> {
  const { captureException } = await import("@sentry/browser");
  captureException(error);
}

export function reportCaughtError(error: unknown): void {
  void capture(error);
}
