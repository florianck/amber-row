import { screen, within } from "@testing-library/react";
import { useTranslation } from "react-i18next";
import { expect, test } from "vitest";
import { Toasts } from "../../../components/toast";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { watchSavedFiles } from "../../../testing/savedFiles";
import { server } from "../../../testing/server";
import { menuHandlers } from "../menuHandlers";
import { announceSavedOnMenu } from "../MenuPagePrinting";

function NewBottleForm() {
  const { t } = useTranslation("menus");
  return (
    <button
      type="button"
      onClick={() => {
        announceSavedOnMenu("b1", t);
      }}
    >
      Speichern
    </button>
  );
}

async function saveANewBottle() {
  const rendered = renderWithProviders(
    <>
      <Toasts />
      <NewBottleForm />
    </>,
  );
  await screen.findByRole("region", { name: "Notifications" });
  await rendered.person.click(screen.getByRole("button", { name: "Speichern" }));
  return rendered;
}

test("the toast after saving a new Bottle prints just its Menu Page", async () => {
  const { saved } = watchSavedFiles();
  server.use(menuHandlers.menuPage("b1", "Kartenseite Metaxa 12 Stars.pdf"));
  const { person } = await saveANewBottle();

  const toast = await screen.findByRole("dialog", { name: "Gespeichert und auf der Karte" });
  await person.click(within(toast).getByRole("button", { name: "Kartenseite drucken" }));

  await expect.poll(() => saved.map((file) => file.name)).toEqual(["Kartenseite Metaxa 12 Stars.pdf"]);
});

test("a Menu Page that cannot be printed from the toast says so", async () => {
  watchSavedFiles();
  server.use(menuHandlers.refusesPrinting("/api/bottles/b1/menu-page", "menus.menu-page-not-found"));
  const { person } = await saveANewBottle();

  const toast = await screen.findByRole("dialog", { name: "Gespeichert und auf der Karte" });
  await person.click(within(toast).getByRole("button", { name: "Kartenseite drucken" }));

  expect(
    await screen.findByText("Die Kartenseite ließ sich nicht erstellen. Versuch es bitte noch einmal."),
  ).toBeVisible();
});
