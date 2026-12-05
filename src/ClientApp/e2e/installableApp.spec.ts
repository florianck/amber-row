import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./test";

interface Manifest {
  lang: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; purpose: string }[];
}

function isManifest(value: unknown): value is Manifest {
  return typeof value === "object" && value !== null && "icons" in value && Array.isArray(value.icons);
}

async function readManifest(page: Page, request: APIRequestContext): Promise<Manifest> {
  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest: unknown = await (await request.get(manifestUrl ?? "")).json();
  if (!isManifest(manifest)) {
    throw new Error("The manifest lists no icons.");
  }
  return manifest;
}

async function untilTheServiceWorkerControlsThePage(page: Page) {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

test("Amber Row installs as a German, dark, standalone app with its icons", async ({ page, request }) => {
  await page.goto("/");

  const manifest = await readManifest(page, request);
  expect(manifest).toMatchObject({
    lang: "de",
    display: "standalone",
    background_color: "#0f0d0b",
    theme_color: "#0f0d0b",
  });
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0f0d0b");
  expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual([
    "192x192 any",
    "512x512 any",
    "512x512 maskable",
  ]);
  const appleTouchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const icon of [...manifest.icons.map(({ src }) => src), appleTouchIcon ?? ""]) {
    const response = await request.get(icon);
    expect(response.headers()["content-type"], icon).toBe("image/png");
  }
});

test("offline, the app shell with its fonts and icons still loads, but no API answer comes from a cache", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await untilTheServiceWorkerControlsThePage(page);
  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();

  await context.setOffline(true);
  const shell = await page.reload();
  expect(shell?.fromServiceWorker()).toBe(true);

  const offline = await page.evaluate(async () => {
    const fontFiles = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule) => rule instanceof CSSFontFaceRule)
      .flatMap((rule) => /url\("?([^")]+\.woff2)"?\)/u.exec(rule.style.getPropertyValue("src"))?.[1] ?? []);
    const icons = ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"];
    const loads = await Promise.all(
      [...fontFiles, ...icons].map(async (file) => ({ file, ok: (await fetch(file)).ok })),
    );
    const api = await fetch("/api/status").then(
      () => "answered",
      () => "unreachable",
    );
    return { fontFiles, failed: loads.filter(({ ok }) => !ok).map(({ file }) => file), api };
  });
  expect(offline.fontFiles).not.toHaveLength(0);
  expect(offline.failed).toEqual([]);
  expect(offline.api).toBe("unreachable");
});
