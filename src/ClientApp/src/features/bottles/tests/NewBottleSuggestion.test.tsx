import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { suggestedFields } from "../../autofill/autofillHandlers";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { renderPage, save, startReading, suggest } from "./newBottlePage";

const metaxa = suggestedFields({
  name: { value: "Metaxa 12 Stars", source: "label", quote: null },
  producer: { value: "Metaxa", source: "label", quote: null },
  spiritCategory: { value: "brandy-and-cognac", source: "label", quote: null },
  style: { value: "Amber Spirit", source: "model-knowledge", quote: null },
  country: { value: "GR", source: "model-knowledge", quote: null },
  ageInYears: { value: 12, source: "label", quote: null },
  alcoholByVolume: { value: 40.5, source: "label", quote: null },
  description: { value: "Weich und warm.", source: "model-knowledge", quote: null },
});

const textbox = (name: string) => screen.getByRole("textbox", { name });

test("the page shows the Autofill panel it is given beside the form", async () => {
  renderPage();

  expect(await screen.findByText("Autofill-Panel")).toBeVisible();
});

test("a suggestion fills the empty fields, the German way, and marks where each value came from", async () => {
  renderPage();
  await screen.findByRole("textbox", { name: "Name" });

  suggest(metaxa);

  expect(textbox("Name")).toHaveValue("Metaxa 12 Stars");
  expect(textbox("Name")).toHaveAccessibleDescription("Vorschlag");
  expect(textbox("Stil")).toHaveValue("Amber Spirit");
  expect(textbox("Stil")).toHaveAccessibleDescription("Ergänzt – bitte prüfen");
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveValue("GR");
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveAccessibleDescription("Ergänzt – bitte prüfen");
  expect(textbox("Alter (Jahre)")).toHaveValue("12");
  expect(textbox("Alkohol (% vol.)")).toHaveValue("40,5");
  expect(textbox("Beschreibung")).toHaveValue("Weich und warm.");
  expect(textbox("Inhalt (ml)")).toHaveValue("");
  expect(textbox("Inhalt (ml)")).toHaveAccessibleDescription("Nicht erkannt");
  expect(textbox("Notiz")).not.toHaveAccessibleDescription(/Vorschlag|Ergänzt|Nicht erkannt/u);
  const category = screen.getByRole("button", { name: "Spirituosenart Brandy & Cognac" });
  expect(category).toHaveAccessibleDescription("Vorschlag");
});

test("a field the Owner typed in keeps their value and carries no mark", async () => {
  const { person } = renderPage();
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Metaxa Private Reserve");

  suggest(metaxa);

  expect(textbox("Name")).toHaveValue("Metaxa Private Reserve");
  expect(textbox("Name")).not.toHaveAccessibleDescription("Vorschlag");
  expect(textbox("Hersteller oder Brennerei")).toHaveValue("Metaxa");
});

test("changing a suggested field makes it the Owner's own and drops its mark", async () => {
  const { person } = renderPage();
  await screen.findByRole("textbox", { name: "Name" });
  suggest(metaxa);

  await person.type(textbox("Stil"), " Reserve");

  expect(textbox("Stil")).toHaveValue("Amber Spirit Reserve");
  expect(textbox("Stil")).not.toHaveAccessibleDescription("Ergänzt – bitte prüfen");
});

test("a country Amber Row does not know stays empty and is marked as not recognised", async () => {
  renderPage();
  await screen.findByRole("textbox", { name: "Name" });

  suggest(suggestedFields({ country: { value: "XX", source: "label", quote: null } }));

  expect(screen.getByRole("combobox", { name: "Land" })).toHaveValue("");
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveAccessibleDescription("Nicht erkannt");
});

test("a newer suggestion replaces the older one in every field the Owner left alone", async () => {
  renderPage();
  await screen.findByRole("textbox", { name: "Name" });
  suggest(metaxa);

  suggest(suggestedFields({ name: { value: "Lagavulin 16", source: "label", quote: null } }));

  expect(textbox("Name")).toHaveValue("Lagavulin 16");
  expect(textbox("Hersteller oder Brennerei")).toHaveValue("");
  expect(screen.getByRole("button", { name: "Spirituosenart Wählen" })).toHaveAccessibleDescription("Nicht erkannt");
});

test("the suggested values are saved like typed ones, without any marks", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b7", cabinetId: "c1" }), received));
  const { person } = renderPage();
  await screen.findByRole("textbox", { name: "Name" });
  suggest(metaxa);

  await person.click(save());

  await waitFor(() => {
    expect(received).toHaveLength(1);
  });
  expect(received[0]).toMatchObject({
    name: "Metaxa 12 Stars",
    producer: "Metaxa",
    spiritCategory: "brandy-and-cognac",
    style: "Amber Spirit",
    country: "GR",
    ageInYears: 12,
    alcoholByVolume: 40.5,
    volumeInMillilitres: null,
    texts: [{ language: "de", description: "Weich und warm." }],
  });
});

test("while Autofill reads the label, the Owner can neither type nor save, and the form comes back with the suggestion", async () => {
  renderPage();
  await screen.findByRole("textbox", { name: "Name" });

  startReading();

  expect(textbox("Name")).toBeDisabled();
  expect(textbox("Nase")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Spirituosenart Wählen" })).toBeDisabled();
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(save()).toHaveAccessibleDescription("Speichern geht, sobald alles ausgefüllt ist.");

  suggest(metaxa);

  expect(textbox("Name")).toBeEnabled();
  expect(textbox("Name")).toHaveValue("Metaxa 12 Stars");
  expect(save()).toHaveAttribute("aria-disabled", "false");
});

test("the private note, which Autofill never fills, is locked while it reads like every other field", async () => {
  renderPage();
  await screen.findByRole("textbox", { name: "Name" });

  startReading();

  expect(textbox("Notiz")).toBeDisabled();
});

test("while Autofill reads the label, every field it will fill says so, and the ones the Owner filled do not", async () => {
  const { person } = renderPage();
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Metaxa Private Reserve");

  startReading();

  expect(textbox("Hersteller oder Brennerei")).toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(textbox("Gaumen")).toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(screen.getByRole("button", { name: /^Spirituosenart/u })).toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(textbox("Name")).not.toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(textbox("Notiz")).not.toHaveAccessibleDescription(/Wird ausgefüllt/u);
});
