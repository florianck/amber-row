import { screen } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { watchSavedFiles } from "../../../testing/savedFiles";
import { server } from "../../../testing/server";
import { BottlePage } from "../BottlePage";
import { aBottle, bottleHandlers } from "../bottleHandlers";

function renderBottle(overrides: Parameters<typeof aBottle>[0] = {}) {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1", ...overrides })));
  return renderWithProviders(
    <>
      <Toasts />
      <BottlePage bottleId="b1" />
    </>,
    { path: "/bottles/b1" },
  );
}

test("the Owner prints a Bottle's Menu Page from its page", async () => {
  const { saved } = watchSavedFiles();
  server.use(
    http.get("*/api/bottles/b1/menu-page", async () => {
      await delay(50);
      return HttpResponse.text("%PDF-1.4", {
        headers: { "Content-Disposition": "attachment; filename*=UTF-8''Kartenseite%20Metaxa.pdf" },
      });
    }),
  );
  const { person } = renderBottle();

  await person.click(await screen.findByRole("button", { name: "Kartenseite" }));

  expect(await screen.findByRole("button", { name: "Wird erstellt …" })).toHaveAttribute("aria-disabled", "true");
  await expect.poll(() => saved.map((file) => file.name)).toEqual(["Kartenseite Metaxa.pdf"]);
  expect(await screen.findByRole("button", { name: "Kartenseite" })).toHaveAttribute("aria-disabled", "false");
});

test.each([
  { state: "Off-menu", overrides: { onMenu: false, offMenu: true } },
  { state: "Finished", overrides: { onMenu: false, finished: true } },
])("a $state Bottle has no Menu Page to print", async ({ overrides }) => {
  renderBottle(overrides);

  const button = await screen.findByRole("button", { name: "Kartenseite" });
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveAccessibleDescription("Nur Flaschen auf der Karte haben eine Kartenseite.");
});
