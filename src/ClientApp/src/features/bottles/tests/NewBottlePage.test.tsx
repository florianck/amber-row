import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { announcedAsSaved, chooseSpiritCategory, renderPage, save } from "./newBottlePage";

test("the form names its Cabinet and asks for every detail with a German label, in a sensible order", async () => {
  renderPage();

  expect(await screen.findByRole("heading", { level: 1, name: "Flasche hinzufügen" })).toBeVisible();
  expect(screen.getByText("in Zuhause")).toBeVisible();
  expect(screen.getByRole("link", { name: "Abbrechen, zurück zum Barschrank" })).toHaveAttribute(
    "href",
    "/cabinets/c1",
  );
  const fields: Element[] = [
    screen.getByRole("textbox", { name: "Name" }),
    screen.getByRole("textbox", { name: "Hersteller oder Brennerei" }),
    screen.getByRole("button", { name: "Spirituosenart Wählen" }),
    screen.getByRole("textbox", { name: "Stil" }),
    screen.getByRole("combobox", { name: "Land" }),
    screen.getByRole("textbox", { name: "Region" }),
    screen.getByRole("textbox", { name: "Alter (Jahre)" }),
    screen.getByRole("textbox", { name: "Alkohol (% vol.)" }),
    screen.getByRole("textbox", { name: "Inhalt (ml)" }),
    screen.getByRole("textbox", { name: "Beschreibung" }),
    screen.getByRole("textbox", { name: "Nase" }),
    screen.getByRole("textbox", { name: "Gaumen" }),
    screen.getByRole("textbox", { name: "Abgang" }),
    screen.getByRole("textbox", { name: "Notiz" }),
    save(),
  ];
  const controls = [...document.querySelectorAll("input, select, textarea, button")];
  expect(controls.filter((control) => fields.includes(control))).toEqual(fields);
  const sections = ["Angaben", "Beschreibung", "Verkostung", "Nur für dich"].map((name) =>
    screen.getByRole("group", { name }),
  );
  expect(sections.map((section) => section.tagName)).toEqual(["FIELDSET", "FIELDSET", "FIELDSET", "FIELDSET"]);
  const [details = document.body, , tasting = document.body] = sections;
  expect(within(details).getByRole("textbox", { name: "Inhalt (ml)" })).toBeVisible();
  expect(within(tasting).getByRole("textbox", { name: "Abgang" })).toBeVisible();
  expect(screen.getByText("Mit * markierte Felder brauchen eine Angabe.")).toBeVisible();
});

test("each field has the input it needs on a phone", async () => {
  renderPage();

  expect(await screen.findByRole("textbox", { name: "Name" })).toBeRequired();
  expect(screen.getByRole("textbox", { name: "Alter (Jahre)" })).toHaveAttribute("inputmode", "numeric");
  expect(screen.getByRole("textbox", { name: "Alkohol (% vol.)" })).toHaveAttribute("inputmode", "decimal");
  expect(screen.getByRole("textbox", { name: "Inhalt (ml)" })).toHaveAttribute("inputmode", "numeric");
  expect(screen.getByRole("textbox", { name: "Stil" })).toHaveAttribute("placeholder", "z. B. Single Malt");
  expect(screen.getByRole("textbox", { name: "Region" })).toHaveAttribute("placeholder", "z. B. Islay");
  expect(screen.getByRole("textbox", { name: "Beschreibung" }).tagName).toBe("TEXTAREA");
  expect(screen.getByRole("textbox", { name: "Hersteller oder Brennerei" })).toHaveAttribute("maxlength", "100");
  expect(screen.getByRole("textbox", { name: "Beschreibung" })).toHaveAttribute("maxlength", "2000");
  expect(screen.getByRole("textbox", { name: "Nase" })).toHaveAttribute("maxlength", "500");
  const note = screen.getByRole("textbox", { name: "Notiz" });
  expect(note).toHaveAccessibleDescription("Gäste sehen die Notiz nie, weder auf der Karte noch gedruckt.");
  expect(note).toHaveAttribute("placeholder", "z. B. Geschenk von …");
});

test("countries are listed by their German names, the frequent ones first", async () => {
  renderPage();

  const country = await screen.findByRole("combobox", { name: "Land" });
  expect(country).toHaveValue("");
  const [none, ...rest] = within(country).getAllByRole("option");
  expect(none).toHaveTextContent("Nicht angegeben");
  expect(rest.slice(0, 8).map((option) => option.textContent)).toEqual([
    "Deutschland",
    "Frankreich",
    "Irland",
    "Italien",
    "Japan",
    "Mexiko",
    "Vereinigte Staaten",
    "Vereinigtes Königreich",
  ]);
  expect(rest.slice(8, 11).map((option) => option.textContent)).toEqual(["Afghanistan", "Ägypten", "Ålandinseln"]);
  expect(rest).toHaveLength(8 + 249);
});

test("saving waits for a Spirit Category, chosen from a grid sheet", async () => {
  const { person } = renderPage();
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Monkey 47");

  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(save()).toHaveAccessibleDescription("Bitte wähle eine Spirituosenart.");
  await person.click(screen.getByRole("button", { name: "Spirituosenart Wählen" }));
  const sheet = await screen.findByRole("dialog", { name: "Spirituosenart" });
  expect(sheet).toHaveAccessibleDescription("Danach ist die Karte gruppiert.");
  expect(
    within(sheet)
      .getAllByRole("button")
      .map((option) => option.textContent),
  ).toEqual(["Whisky", "Brandy & Cognac", "Rum", "Gin", "Wodka", "Tequila & Mezcal", "Likör", "Sonstiges"]);
  await person.click(within(sheet).getByRole("button", { name: "Gin" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(screen.getByRole("button", { name: "Spirituosenart Gin" })).toBeVisible();
  expect(save()).not.toHaveAttribute("aria-disabled", "true");
  expect(screen.queryByText("Bitte wähle eine Spirituosenart.")).not.toBeInTheDocument();
  await person.click(screen.getByRole("button", { name: "Spirituosenart Gin" }));
  expect(
    within(await screen.findByRole("dialog", { name: "Spirituosenart" })).getByRole("button", { name: "Gin" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("a complete Bottle is saved with German numbers read right, then the Bottle's page opens with a toast", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), received));
  const { person, router } = renderPage();

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "  Metaxa 12 Stars ");
  await person.type(screen.getByRole("textbox", { name: "Hersteller oder Brennerei" }), "Metaxa");
  await chooseSpiritCategory(person, "Brandy & Cognac");
  await person.type(screen.getByRole("textbox", { name: "Stil" }), "Amber Spirit");
  await person.selectOptions(screen.getByRole("combobox", { name: "Land" }), "Griechenland");
  await person.type(screen.getByRole("textbox", { name: "Region" }), "Attika");
  await person.type(screen.getByRole("textbox", { name: "Alter (Jahre)" }), "12");
  await person.type(screen.getByRole("textbox", { name: "Alkohol (% vol.)" }), "40,5");
  await person.type(screen.getByRole("textbox", { name: "Inhalt (ml)" }), "1.000");
  await person.type(screen.getByRole("textbox", { name: "Beschreibung" }), "Griechischer Brandy.");
  await person.type(screen.getByRole("textbox", { name: "Nase" }), "Honig");
  await person.type(screen.getByRole("textbox", { name: "Gaumen" }), "Karamell");
  await person.type(screen.getByRole("textbox", { name: "Abgang" }), "Warm");
  await person.type(screen.getByRole("textbox", { name: "Notiz" }), "Geschenk von Niko");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([
    {
      name: "Metaxa 12 Stars",
      producer: "Metaxa",
      spiritCategory: "brandy-and-cognac",
      style: "Amber Spirit",
      country: "GR",
      region: "Attika",
      ageInYears: 12,
      alcoholByVolume: 40.5,
      volumeInMillilitres: 1000,
      privateNote: "Geschenk von Niko",
      photo: null,
      texts: [
        { language: "de", description: "Griechischer Brandy.", nose: "Honig", palate: "Karamell", finish: "Warm" },
      ],
    },
  ]);
  await waitFor(() => {
    expect(announcedAsSaved()).toEqual(["b1"]);
  });
});

test("a name and a Spirit Category are enough; empty fields are sent as nothing", async () => {
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(aBottle({ id: "b1", cabinetId: "c1" }), received));
  const { person, router } = renderPage();

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Monkey 47");
  await person.type(screen.getByRole("textbox", { name: "Stil" }), "   ");
  await person.type(screen.getByRole("textbox", { name: "Alkohol (% vol.)" }), "47.0");
  await chooseSpiritCategory(person, "Gin");
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([
    {
      name: "Monkey 47",
      producer: null,
      spiritCategory: "gin",
      style: null,
      country: null,
      region: null,
      ageInYears: null,
      alcoholByVolume: 47,
      volumeInMillilitres: null,
      privateNote: null,
      photo: null,
      texts: [{ language: "de", description: null, nose: null, palate: null, finish: null }],
    },
  ]);
});

test.each([
  ["Alter (Jahre)", "0", "Ganze Jahre von 1 bis 100."],
  ["Alter (Jahre)", "101", "Ganze Jahre von 1 bis 100."],
  ["Alter (Jahre)", "1,5", "Ganze Jahre von 1 bis 100."],
  ["Alkohol (% vol.)", "100,1", "Von 0 bis 100, höchstens eine Nachkommastelle."],
  ["Alkohol (% vol.)", "-1", "Von 0 bis 100, höchstens eine Nachkommastelle."],
  ["Inhalt (ml)", "10.001", "Ganze Milliliter von 1 bis 10.000."],
  ["Inhalt (ml)", "1.00", "Ganze Milliliter von 1 bis 10.000."],
])("%s %s is refused", async (label, typed, message) => {
  const { person } = renderPage();
  const field = await screen.findByRole("textbox", { name: label });
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Flasche");
  await chooseSpiritCategory(person, "Rum");
  await person.type(field, typed);

  await person.click(save());

  expect(field).toHaveAccessibleDescription(message);
});

test.each([
  ["Alter (Jahre)", "1"],
  ["Alter (Jahre)", "100"],
  ["Alkohol (% vol.)", "0"],
  ["Alkohol (% vol.)", "100"],
  ["Inhalt (ml)", "1"],
  ["Inhalt (ml)", "10.000"],
  ["Inhalt (ml)", "10000"],
])("%s %s is accepted", async (label, typed) => {
  server.use(bottleHandlers.adds(aBottle()));
  const { person } = renderPage();
  const field = await screen.findByRole("textbox", { name: label });
  await person.type(screen.getByRole("textbox", { name: "Name" }), "Flasche");
  await chooseSpiritCategory(person, "Rum");
  await person.type(field, typed);

  await person.click(save());

  expect(field).not.toHaveAccessibleDescription();
});

test("while the Bottle is saved the button says so", async () => {
  server.use(
    http.post("*/api/cabinets/c1/bottles", async () => {
      await delay("infinite");
      return HttpResponse.json(aBottle(), { status: 201 });
    }),
  );
  const { person } = renderPage();
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Flasche");
  await chooseSpiritCategory(person, "Rum");

  await person.click(save());

  expect(await screen.findByRole("button", { name: "Wird gespeichert …" })).toHaveAttribute("aria-disabled", "true");
});

test.each([
  ["bottles.country-unknown", 400, "Wähle das Land aus der Liste."],
  ["bottles.cabinet-not-found", 404, "Diesen Barschrank gibt es nicht mehr."],
  ["bottles.text-too-long", 400, "Ein Text ist zu lang."],
  ["photos.not-found", 404, "Das Foto ist nicht mehr da. Lade es bitte noch einmal hoch."],
  ["photos.key-reused", 400, "Dieses Foto gehört schon zu einer anderen Flasche. Nimm bitte ein neues auf."],
  ["something.else", 500, "Das hat nicht geklappt. Versuch es bitte noch einmal."],
])("a refusal %s is explained", async (code, status, message) => {
  server.use(bottleHandlers.refusesAdding("c1", code, status));
  const { person } = renderPage();
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Flasche");
  await chooseSpiritCategory(person, "Rum");

  await person.click(save());

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});
