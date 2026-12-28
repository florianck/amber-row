/** Vercel gives the build the variables the API runs with; other hosts set them only on the running container. */
export const errorReportingTag = (env: Readonly<Record<string, string | undefined>>, release: string) => {
  if (env["VERCEL"] !== "1") {
    return [];
  }
  const dsn = env["Sentry__PwaDsn"]?.trim() ?? "";
  const settings = {
    dsn: dsn === "" ? null : dsn,
    environment: env["Sentry__Environment"] ?? env["VERCEL_ENV"] ?? "production",
    release,
  };
  return [
    { tag: "meta", attrs: { name: "error-reporting", content: JSON.stringify(settings) }, injectTo: "head" as const },
  ];
};
