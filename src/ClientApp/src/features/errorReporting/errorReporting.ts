import { errorReportingApi, firstAnswer } from "../../apiClient/apiClient";
import type { ErrorReportingSettings } from "../../apiClient/generated/data-contracts";

const patienceForTheFirstAnswer = 10_000;

let started: Promise<void> = Promise.resolve();

function isSettings(value: unknown): value is ErrorReportingSettings {
  return typeof value === "object" && value !== null && "dsn" in value && "environment" in value && "release" in value;
}

function builtIntoThePage(): ErrorReportingSettings | undefined {
  const content = document.querySelector<HTMLMetaElement>('meta[name="error-reporting"]')?.content;
  const settings: unknown = content === undefined ? undefined : JSON.parse(content);
  return isSettings(settings) ? settings : undefined;
}

function firstAnswerOrPatienceRunsOut(): Promise<unknown> {
  const patience = new Promise((resolve) => {
    globalThis.setTimeout(resolve, patienceForTheFirstAnswer);
  });
  return Promise.race([firstAnswer, patience]);
}

async function askedOfTheApi(): Promise<ErrorReportingSettings | null> {
  await firstAnswerOrPatienceRunsOut();
  return errorReportingApi.getErrorReporting().then(
    (response) => response.data,
    () => null,
  );
}

function holdUncaughtErrors() {
  const held: unknown[] = [];
  const listening = new AbortController();
  const until = { signal: listening.signal };
  globalThis.addEventListener(
    "error",
    ({ error }: ErrorEvent) => {
      held.push(error);
    },
    until,
  );
  globalThis.addEventListener(
    "unhandledrejection",
    ({ reason }: PromiseRejectionEvent) => {
      held.push(reason);
    },
    until,
  );
  return {
    release: (): unknown[] => {
      listening.abort();
      return held;
    },
  };
}

async function start(): Promise<void> {
  const uncaught = holdUncaughtErrors();
  const settings = builtIntoThePage() ?? (await askedOfTheApi());
  if (settings === null || settings.dsn === null) {
    uncaught.release();
    return;
  }
  const { init, captureException } = await import("@sentry/browser");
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
  for (const error of uncaught.release()) {
    captureException(error);
  }
}

export function startErrorReporting(): Promise<void> {
  started = start();
  return started;
}

async function capture(error: unknown): Promise<void> {
  await started;
  const { captureException } = await import("@sentry/browser");
  captureException(error);
}

export function reportCaughtError(error: unknown): void {
  void capture(error);
}
