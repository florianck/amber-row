import type { Page } from "@playwright/test";
import { expect } from "./test";

export const month = (offset = 0) => {
  const now = new Date();
  const berlin = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", month: "numeric", year: "numeric" })
    .formatToParts(now)
    .reduce<Record<string, number>>((parts, part) => ({ ...parts, [part.type]: Number(part.value) }), {});
  return new Intl.DateTimeFormat("de-DE", { month: "long", timeZone: "UTC" }).format(
    Date.UTC(berlin["year"] ?? 0, (berlin["month"] ?? 1) - 1 + offset, 1),
  );
};

// A small photo is enough here: the stub answers whatever it shows.
export async function aBottlePhoto(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(300, 400);
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("No 2D canvas in this browser.");
    }
    context.fillStyle = "#8a5a1c";
    context.fillRect(100, 60, 100, 320);
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCodePoint(byte);
    }
    return btoa(binary);
  });
  return { name: "lagavulin.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
}

export async function untilAutofillHasFilledTheForm(page: Page) {
  await expect(page.getByText("Automatisch ausgefüllt")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name", exact: true })).not.toHaveValue("");
}
