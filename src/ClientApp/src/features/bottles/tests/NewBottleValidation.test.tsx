import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import openapi from "../../../../../AmberRow.Api/openapi.json";
import { server } from "../../../testing/server";
import { suggestedFields } from "../../autofill/autofillHandlers";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { chooseSpiritCategory, renderPage, save, suggest } from "./newBottlePage";

const textbox = (name: string) => screen.getByRole("textbox", { name });

async function enter(person: ReturnType<typeof renderPage>["person"], name: string, typed: string) {
  await person.clear(textbox(name));
  await person.click(textbox(name));
  await person.paste(typed);
}

async function fillTheRequiredFields(person: ReturnType<typeof renderPage>["person"]) {
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Flasche");
  await chooseSpiritCategory(person, "Rum");
}

test("a missing name or numbers that cannot be are explained at their field and not sent", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle(), received));
  const { person } = renderPage();
  await chooseSpiritCategory(person, "Rum");
  const age = screen.getByRole("textbox", { name: "Alter (Jahre)" });
  const alcohol = screen.getByRole("textbox", { name: "Alkohol (% vol.)" });
  const volume = screen.getByRole("textbox", { name: "Inhalt (ml)" });
  await person.type(age, "zwölf");
  await person.type(alcohol, "40,55");
  await person.type(volume, "0");

  await person.click(save());

  expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription("Gib der Flasche einen Namen.");
  expect(age).toHaveAccessibleDescription("Ganze Jahre von 1 bis 100.");
  expect(alcohol).toHaveAccessibleDescription("Von 0 bis 100, höchstens eine Nachkommastelle.");
  expect(volume).toHaveAccessibleDescription("Ganze Milliliter von 1 bis 10.000.");
  expect(received).toEqual([]);
});

test("a name over 100 characters is explained", async () => {
  const { person } = renderPage();
  const name = await screen.findByRole("textbox", { name: "Name" });
  await chooseSpiritCategory(person, "Rum");
  await person.type(name, "x".repeat(101));

  await person.click(save());

  expect(name).toHaveAccessibleDescription("Der Name hat höchstens 100 Zeichen.");
});

test("a text over its limit is marked at its field, the first one is focused, and nothing is sent", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ cabinetId: "c1" }), received));
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
  const { person } = renderPage();
  await fillTheRequiredFields(person);
  await enter(person, "Hersteller oder Brennerei", "x".repeat(101));
  await enter(person, "Beschreibung", "x".repeat(2001));
  await enter(person, "Nase", "x".repeat(501));

  await person.click(save());

  const producer = textbox("Hersteller oder Brennerei");
  expect(producer).toHaveAttribute("aria-invalid", "true");
  expect(producer).toHaveAccessibleDescription("Höchstens 100 Zeichen.");
  expect(textbox("Beschreibung")).toHaveAccessibleDescription("Höchstens 2.000 Zeichen.");
  expect(textbox("Nase")).toHaveAccessibleDescription("Höchstens 500 Zeichen.");
  expect(textbox("Stil")).not.toHaveAttribute("aria-invalid");
  expect(producer).toHaveFocus();
  expect(scrolled).toHaveBeenLastCalledWith({ block: "center" });
  expect(scrolled.mock.contexts.at(-1)).toBe(producer);
  expect(received).toEqual([]);
});

test("shortening a text below its limit clears its mark", async () => {
  const { person } = renderPage();
  await fillTheRequiredFields(person);
  await enter(person, "Region", "x".repeat(61));
  await person.click(save());
  expect(textbox("Region")).toHaveAttribute("aria-invalid", "true");

  await person.type(textbox("Region"), "{Backspace}");

  expect(textbox("Region")).not.toHaveAttribute("aria-invalid");
  expect(textbox("Region")).not.toHaveAccessibleDescription();
});

test("a limit counts the text without the spaces around it, like the server", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ cabinetId: "c1" }), received));
  const { person } = renderPage();
  await fillTheRequiredFields(person);
  await enter(person, "Stil", ` ${"x".repeat(60)}  `);

  await person.click(save());

  await vi.waitFor(() => {
    expect(received).toEqual([expect.objectContaining({ style: "x".repeat(60) })]);
  });
});

test("a count shows how close a text is to its limit", async () => {
  const { person } = renderPage();
  await fillTheRequiredFields(person);

  await enter(person, "Stil", "x".repeat(53));
  expect(screen.queryByText(/\/60$/u)).toBeNull();
  await person.type(textbox("Stil"), "x");
  expect(screen.getByText("54/60")).toBeVisible();
  await enter(person, "Beschreibung", "x".repeat(2001));
  expect(screen.getByText("2.001/2.000")).toHaveAttribute("data-over");
});

test("a suggested text over its limit is marked when saving", async () => {
  const { person } = renderPage();
  await fillTheRequiredFields(person);
  suggest(suggestedFields({ description: { value: "x".repeat(2001), source: "model-knowledge", quote: null } }));

  await person.click(save());

  expect(textbox("Beschreibung")).toHaveAttribute("aria-invalid", "true");
  expect(textbox("Beschreibung")).toHaveAccessibleDescription(/Höchstens 2.000 Zeichen\.$/u);
  expect(textbox("Beschreibung")).toHaveFocus();
});

test.each([
  ["bottles.name-too-long", "Name", "Der Name hat höchstens 100 Zeichen."],
  ["bottles.producer-too-long", "Hersteller oder Brennerei", "Höchstens 100 Zeichen."],
  ["bottles.style-too-long", "Stil", "Höchstens 60 Zeichen."],
  ["bottles.age-invalid", "Alter (Jahre)", "Ganze Jahre von 1 bis 100."],
  ["bottles.note-too-long", "Notiz", /Höchstens 1.000 Zeichen\.$/u],
])("a refusal %s is marked at its field instead of below the form", async (code, field, message) => {
  server.use(bottleHandlers.refusesAdding("c1", code));
  const { person } = renderPage();
  await fillTheRequiredFields(person);

  await person.click(save());

  await vi.waitFor(() => {
    expect(textbox(field)).toHaveAttribute("aria-invalid", "true");
  });
  expect(textbox(field)).toHaveAccessibleDescription(message);
  expect(textbox(field)).toHaveFocus();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a refusal marked at a field goes away once the field changes", async () => {
  server.use(bottleHandlers.refusesAdding("c1", "bottles.producer-too-long"));
  const { person } = renderPage();
  await fillTheRequiredFields(person);
  await person.click(save());
  await vi.waitFor(() => {
    expect(textbox("Hersteller oder Brennerei")).toHaveAttribute("aria-invalid", "true");
  });

  await person.type(textbox("Hersteller oder Brennerei"), "Metaxa");

  expect(textbox("Hersteller oder Brennerei")).not.toHaveAttribute("aria-invalid");
});

const { NewBottle, BottleTexts } = openapi.components.schemas;

test.each([
  ["Name", NewBottle.properties.name.maxLength],
  ["Hersteller oder Brennerei", NewBottle.properties.producer.maxLength],
  ["Stil", NewBottle.properties.style.maxLength],
  ["Region", NewBottle.properties.region.maxLength],
  ["Notiz", NewBottle.properties.privateNote.maxLength],
  ["Beschreibung", BottleTexts.properties.description.maxLength],
  ["Nase", BottleTexts.properties.nose.maxLength],
  ["Gaumen", BottleTexts.properties.palate.maxLength],
  ["Abgang", BottleTexts.properties.finish.maxLength],
])("%s takes as many characters as the API contract allows, and not one more", async (field, limit) => {
  const { person } = renderPage();
  await fillTheRequiredFields(person);
  await enter(person, field, "x".repeat(limit + 1));

  await person.click(save());
  expect(textbox(field)).toHaveAttribute("aria-invalid", "true");
  await person.type(textbox(field), "{Backspace}");

  expect(textbox(field)).not.toHaveAttribute("aria-invalid");
});
