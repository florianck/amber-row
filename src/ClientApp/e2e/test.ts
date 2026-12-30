import { AxeBuilder } from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

const blockingImpacts = new Set(["serious", "critical"]);

export async function expectAccessible(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.timeline === document.timeline &&
            animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
        )
        .map((animation) => animation.finished.catch(() => animation)),
    ),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations
    .filter((violation) => blockingImpacts.has(violation.impact ?? ""))
    .map(({ id, impact, help, nodes }) => ({
      id,
      impact,
      help,
      targets: nodes.map((node) => node.target.join(" ")),
    }));
  expect(blocking, "serious or critical accessibility violations").toEqual([]);
}

export const test = base.extend<{ accessibility: void }>({
  accessibility: [
    async ({ page }, use) => {
      await use();
      await expectAccessible(page);
    },
    { auto: true },
  ],
});

export { expect };
