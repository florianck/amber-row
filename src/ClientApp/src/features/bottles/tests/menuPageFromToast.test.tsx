import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { watchSavedFiles } from "../../../testing/savedFiles";
import { server } from "../../../testing/server";
import { menuHandlers } from "../../menus/menuHandlers";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { chooseSpiritCategory, renderPage, save } from "./newBottlePage";

async function saveANewBottle() {
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), []));
  const rendered = renderPage();
  await rendered.person.type(await screen.findByRole("textbox", { name: "Name" }), "Metaxa 12 Stars");
  await chooseSpiritCategory(rendered.person, "Brandy & Cognac");
  await rendered.person.click(save());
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
