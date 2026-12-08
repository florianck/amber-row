import { screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../bottleHandlers";
import { renderEdit, save } from "./editBottlePage";

const metaxaDetails = {
  name: "Metaxa 12 Stars",
  producer: "Metaxa",
  spiritCategory: "brandy-and-cognac",
  style: "Amber Spirit",
  country: "GR",
  region: "Attika",
  ageInYears: 12,
  alcoholByVolume: 40,
  volumeInMillilitres: 700,
  privateNote: "Geschenk von Niko, Athen 2025.",
  stock: 1,
  texts: [
    {
      language: "de",
      description: "Griechischer Brandy, vermählt mit Muskatwein aus Samos und Rosenblättern.",
      nose: "Honig, Rosenblätter, Rosinen",
      palate: "Weich, Karamell, Eiche, Muskat",
      finish: "Mittellang, warm und süß",
    },
  ],
};

const cabinet = () => screen.getByRole("combobox", { name: "Barschrank" });

test("the Bottle's Cabinet is chosen from the Owner's own Cabinets", async () => {
  renderEdit();

  expect(await screen.findByRole("combobox", { name: "Barschrank" })).toHaveValue("c1");
  expect(within(screen.getByRole("group", { name: "Standort" })).getByRole("combobox")).toBe(cabinet());
  expect(
    within(cabinet())
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual(["Zuhause", "Büro"]);
  expect(cabinet()).toHaveAccessibleDescription("Ziehst du mit der Flasche um, wähle hier ihren neuen Barschrank.");
});

test("moving a Bottle to another Cabinet saves the new Cabinet with the other changes", async () => {
  const { person, router, received } = renderEdit();

  await person.selectOptions(await screen.findByRole("combobox", { name: "Barschrank" }), "Büro");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([{ details: metaxaDetails, offMenu: false, finished: false, cabinetId: "c2" }]);
});

test("deleting a Bottle asks first, and cancelling keeps it", async () => {
  const deleted: string[] = [];
  const { person, router } = renderEdit();
  server.use(bottleHandlers.deletes("b1", deleted));

  await person.click(await screen.findByRole("button", { name: "Flasche löschen" }));
  const confirmation = await screen.findByRole("dialog", { name: "Flasche löschen?" });
  expect(confirmation).toHaveAccessibleDescription("„Metaxa 12 Stars“ verschwindet endgültig aus deinem Barschrank.");
  await person.click(within(confirmation).getByRole("button", { name: "Abbrechen" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Flasche löschen?" })).not.toBeInTheDocument();
  });
  expect(deleted).toEqual([]);
  expect(router.state.location.pathname).toBe("/bottles/b1/edit");
});

test("a confirmed deletion removes the Bottle and opens its Cabinet with a toast, the button busy until then", async () => {
  const deleted: string[] = [];
  const { person, router } = renderEdit();
  server.use(bottleHandlers.deletes("b1", deleted));

  await person.click(await screen.findByRole("button", { name: "Flasche löschen" }));
  await person.click(
    within(await screen.findByRole("dialog", { name: "Flasche löschen?" })).getByRole("button", {
      name: "Endgültig löschen",
    }),
  );

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c1");
  });
  expect(deleted).toEqual(["b1"]);
  expect(await screen.findByText("Flasche gelöscht")).toBeVisible();
  expect(screen.getByRole("button", { name: "Wird gelöscht …" })).toHaveAttribute("aria-disabled", "true");
});

test("a refused deletion is explained in the confirmation", async () => {
  const { person, router } = renderEdit();
  server.use(bottleHandlers.refusesDeletion("b1"));

  await person.click(await screen.findByRole("button", { name: "Flasche löschen" }));
  const confirmation = await screen.findByRole("dialog", { name: "Flasche löschen?" });
  await person.click(within(confirmation).getByRole("button", { name: "Endgültig löschen" }));

  expect(await within(confirmation).findByRole("alert")).toHaveTextContent("Diese Flasche gibt es nicht mehr.");
  expect(within(confirmation).getByRole("button", { name: "Endgültig löschen" })).toBeEnabled();
  expect(router.state.location.pathname).toBe("/bottles/b1/edit");
});

test("a running deletion says so and cannot be sent twice", async () => {
  const { person } = renderEdit();
  server.use(http.delete("*/api/bottles/b1", () => delay("infinite")));

  await person.click(await screen.findByRole("button", { name: "Flasche löschen" }));
  const confirmation = await screen.findByRole("dialog", { name: "Flasche löschen?" });
  await person.click(within(confirmation).getByRole("button", { name: "Endgültig löschen" }));

  expect(await within(confirmation).findByRole("button", { name: "Wird gelöscht …" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});
