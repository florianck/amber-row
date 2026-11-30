import { screen } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { useConnection } from "../../../components/connection";
import { Toasts } from "../../../components/toast";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { watchSavedFiles } from "../../../testing/savedFiles";
import { server } from "../../../testing/server";
import { MenuPageButton, MenuPageHint } from "../MenuPagePrinting";

function BottleTools({ onMenu }: { onMenu: boolean }) {
  const connection = useConnection();
  const bottle = { id: "b1", onMenu };
  return (
    <>
      <MenuPageButton bottle={bottle} connection={connection} />
      {connection.hint}
      <MenuPageHint bottle={bottle} />
    </>
  );
}

function renderBottle({ onMenu = true }: { onMenu?: boolean } = {}) {
  return renderWithProviders(
    <>
      <Toasts />
      <BottleTools onMenu={onMenu} />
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
  expect(screen.queryByText("Nur Flaschen auf der Karte haben eine Kartenseite.")).toBeNull();
});

test.each([
  { state: "Off-menu", onMenu: false },
  { state: "Finished", onMenu: false },
])("a $state Bottle has no Menu Page to print", async ({ onMenu }) => {
  renderBottle({ onMenu });

  const button = await screen.findByRole("button", { name: "Kartenseite" });
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveAccessibleDescription("Nur Flaschen auf der Karte haben eine Kartenseite.");
});

test("offline, a Menu Page is not printed", async () => {
  renderBottle();
  await screen.findByRole("button", { name: "Kartenseite" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Kartenseite" }))).toEqual(needingConnection);
});
