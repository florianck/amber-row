import type { Page } from "@playwright/test";
import { expect } from "./test";

export const phoneWidths = [320, 360, 390, 430];
export const phone = { width: 360, height: 780 };

export async function expectNoSidewaysScrolling(page: Page, screen: string) {
  for (const width of phoneWidths) {
    await page.setViewportSize({ width, height: phone.height });
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect.soft(innerWidth, `${screen} at ${width.toString()} px zooms out`).toBe(width);
    expect.soft(scrollWidth, `${screen} at ${width.toString()} px scrolls sideways`).toBeLessThanOrEqual(innerWidth);
  }
  await page.setViewportSize(phone);
}
