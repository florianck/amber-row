import { describe, expect, test } from "vitest";
import { errorReportingTag } from "../errorReportingTag.ts";

const dsn = "https://0123456789abcdef@o1.ingest.de.sentry.io/2";

const settingsOf = (env: Record<string, string>): unknown => {
  const [tag] = errorReportingTag(env, "3f2a9c1");
  return tag === undefined ? undefined : JSON.parse(tag.attrs.content);
};

describe("the error reporting settings built into the page", () => {
  test("carry the PWA's DSN, environment and release on Vercel", () => {
    expect(settingsOf({ VERCEL: "1", VERCEL_ENV: "preview", Sentry__PwaDsn: dsn })).toEqual({
      dsn,
      environment: "preview",
      release: "3f2a9c1",
    });
    expect(settingsOf({ VERCEL: "1", Sentry__PwaDsn: dsn, Sentry__Environment: "staging" })).toMatchObject({
      environment: "staging",
    });
  });

  test("say that reporting is off when Vercel has no DSN, so the app need not ask", () => {
    expect(settingsOf({ VERCEL: "1", Sentry__PwaDsn: " " })).toMatchObject({ dsn: null, environment: "production" });
  });

  test("are left out elsewhere, where the running API knows them", () => {
    expect(settingsOf({ Sentry__PwaDsn: dsn })).toBeUndefined();
  });
});
