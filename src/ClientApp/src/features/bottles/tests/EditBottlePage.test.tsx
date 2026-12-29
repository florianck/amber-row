import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { bottleHandlers, aBottle } from "../bottleHandlers";
import { renderEdit, save } from "./editBottlePage";
import { bottleQueries } from "../bottleQueries";

const shownOnMenu = () => screen.getByRole("switch", { name: "Auf der Karte zeigen" });
const finished = () => screen.getByRole("switch", { name: "Ausgetrunken" });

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

test("the edit page starts with the two switches, then every field filled in", async () => {
  renderEdit({ alcoholByVolume: 40.5, volumeInMillilitres: 1000 });

  expect(await screen.findByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
  expect(screen.getByText("Metaxa 12 Stars", { selector: "p" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Abbrechen, zurück zur Flasche" })).toHaveAttribute("href", "/bottles/b1");
  const menu = screen.getByRole("group", { name: "Auf der Karte" });
  expect(within(menu).getAllByRole("switch")).toEqual([shownOnMenu(), finished()]);
  expect(shownOnMenu()).toBeChecked();
  expect(shownOnMenu()).toHaveAccessibleDescription("Aus: bleibt im Barschrank, Gäste sehen sie nicht.");
  expect(finished()).not.toBeChecked();
  expect(finished()).toHaveAccessibleDescription("Verschwindet von der Karte, bleibt in der Historie.");
  const controls = [...document.querySelectorAll("[role=switch], input:not([type=checkbox]), select, textarea")];
  expect(controls.indexOf(finished())).toBeLessThan(controls.indexOf(screen.getByRole("textbox", { name: "Name" })));
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Metaxa 12 Stars");
  expect(screen.getByRole("textbox", { name: "Hersteller oder Brennerei" })).toHaveValue("Metaxa");
  expect(screen.getByRole("button", { name: "Spirituosenart Brandy & Cognac" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Stil" })).toHaveValue("Amber Spirit");
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveValue("GR");
  expect(screen.getByRole("textbox", { name: "Region" })).toHaveValue("Attika");
  expect(screen.getByRole("textbox", { name: "Alter (Jahre)" })).toHaveValue("12");
  expect(screen.getByRole("textbox", { name: "Alkohol (% vol.)" })).toHaveValue("40,5");
  expect(screen.getByRole("textbox", { name: "Inhalt (ml)" })).toHaveValue("1.000");
  expect(screen.getByRole("textbox", { name: "Beschreibung" })).toHaveValue(
    "Griechischer Brandy, vermählt mit Muskatwein aus Samos und Rosenblättern.",
  );
  expect(screen.getByRole("textbox", { name: "Nase" })).toHaveValue("Honig, Rosenblätter, Rosinen");
  expect(screen.getByRole("textbox", { name: "Gaumen" })).toHaveValue("Weich, Karamell, Eiche, Muskat");
  expect(screen.getByRole("textbox", { name: "Abgang" })).toHaveValue("Mittellang, warm und süß");
  expect(screen.getByRole("textbox", { name: "Notiz" })).toHaveValue("Geschenk von Niko, Athen 2025.");
});

test("an empty Bottle leaves the fields empty and saves them as nothing", async () => {
  const { person, received } = renderEdit({
    producer: null,
    style: null,
    country: null,
    region: null,
    ageInYears: null,
    alcoholByVolume: null,
    volumeInMillilitres: null,
    privateNote: null,
    texts: [],
  });

  expect(await screen.findByRole("textbox", { name: "Hersteller oder Brennerei" })).toHaveValue("");
  for (const name of ["Stil", "Region", "Alter (Jahre)", "Alkohol (% vol.)", "Inhalt (ml)", "Beschreibung", "Nase"]) {
    expect(screen.getByRole("textbox", { name })).toHaveValue("");
  }
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveValue("");
  expect(screen.getByRole("textbox", { name: "Notiz" })).toHaveValue("");
  await person.click(save());

  await waitFor(() => {
    expect(received).toEqual([
      {
        details: {
          name: "Metaxa 12 Stars",
          producer: null,
          spiritCategory: "brandy-and-cognac",
          style: null,
          country: null,
          region: null,
          ageInYears: null,
          alcoholByVolume: null,
          volumeInMillilitres: null,
          privateNote: null,
          stock: 1,
          texts: [{ language: "de", description: null, nose: null, palate: null, finish: null }],
        },
        offMenu: false,
        finished: false,
        cabinetId: "c1",
      },
    ]);
  });
});

test("the texts are read in the Source Language", async () => {
  renderEdit({
    texts: [
      { language: "en", description: "Greek brandy.", nose: null, palate: null, finish: null },
      { language: "de", description: "Griechischer Brandy.", nose: null, palate: null, finish: null },
    ],
  });

  expect(await screen.findByRole("textbox", { name: "Beschreibung" })).toHaveValue("Griechischer Brandy.");
});

test("taking a Bottle off the Menu is saved with every field, then the Bottle's page opens with a toast, the button busy until then", async () => {
  const { person, router, received } = renderEdit();

  await person.click(await screen.findByRole("switch", { name: "Auf der Karte zeigen" }));
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([{ details: metaxaDetails, offMenu: true, finished: false, cabinetId: "c1" }]);
  expect(await screen.findByText("Gespeichert")).toBeVisible();
  expect(screen.getByRole("button", { name: "Wird gespeichert …" })).toHaveAttribute("aria-disabled", "true");
});

test("marking a Bottle Finished keeps it on the Menu switch as it was", async () => {
  const { person, router, received } = renderEdit();

  await person.click(await screen.findByRole("switch", { name: "Ausgetrunken" }));
  await person.click(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/bottles/b1");
  });
  expect(received).toEqual([{ details: metaxaDetails, offMenu: false, finished: true, cabinetId: "c1" }]);
});

test("an Off-menu, Finished Bottle shows both switches flipped and both are undone", async () => {
  const { person, received } = renderEdit({ offMenu: true, finished: true, onMenu: false });

  expect(await screen.findByRole("switch", { name: "Auf der Karte zeigen" })).not.toBeChecked();
  expect(finished()).toBeChecked();
  await person.click(shownOnMenu());
  await person.click(finished());
  await person.click(save());

  await waitFor(() => {
    expect(received).toEqual([{ details: metaxaDetails, offMenu: false, finished: false, cabinetId: "c1" }]);
  });
});

test("a corrected field is sent as typed, with the same rules as adding", async () => {
  const { person, received } = renderEdit();
  const name = await screen.findByRole("textbox", { name: "Name" });
  const age = screen.getByRole("textbox", { name: "Alter (Jahre)" });

  await person.clear(name);
  await person.clear(age);
  await person.type(age, "101");
  await person.click(save());

  expect(name).toHaveAccessibleDescription("Gib der Flasche einen Namen.");
  expect(age).toHaveAccessibleDescription("Ganze Jahre von 1 bis 100.");
  expect(received).toEqual([]);

  await person.type(name, " Metaxa Private Reserve ");
  await person.clear(age);
  await person.clear(screen.getByRole("textbox", { name: "Nase" }));
  await person.click(save());

  await waitFor(() => {
    expect(received).toEqual([
      {
        details: {
          ...metaxaDetails,
          name: "Metaxa Private Reserve",
          ageInYears: null,
          texts: [{ ...metaxaDetails.texts[0], nose: null }],
        },
        offMenu: false,
        finished: false,
        cabinetId: "c1",
      },
    ]);
  });
});

test("a refused edit is explained and the page stays open", async () => {
  const { person, router } = renderEdit();
  server.use(bottleHandlers.refusesEditing("b1", "bottles.not-found", 404));

  await person.click(await screen.findByRole("switch", { name: "Ausgetrunken" }));
  await person.click(save());

  expect(await screen.findByRole("alert")).toHaveTextContent("Diese Flasche gibt es nicht mehr.");
  expect(router.state.location.pathname).toBe("/bottles/b1/edit");
  expect(save()).toHaveTextContent("Speichern");
});

test("a refusal of one field is marked at that field on the edit page too", async () => {
  const { person } = renderEdit();
  server.use(bottleHandlers.refusesEditing("b1", "bottles.region-too-long"));

  await person.click(await screen.findByRole("switch", { name: "Ausgetrunken" }));
  await person.click(save());

  const region = screen.getByRole("textbox", { name: "Region" });
  await waitFor(() => {
    expect(region).toHaveAttribute("aria-invalid", "true");
  });
  expect(region).toHaveAccessibleDescription("Höchstens 60 Zeichen.");
  expect(region).toHaveFocus();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a change from elsewhere fills an untouched form, and never replaces what was typed", async () => {
  const { person, queryClient } = renderEdit();
  const name = await screen.findByRole("textbox", { name: "Name" });
  const changeElsewhere = (region: string) => {
    act(() => {
      queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1", region }));
    });
  };

  changeElsewhere("Piräus");
  await waitFor(() => {
    expect(screen.getByRole("textbox", { name: "Region" })).toHaveValue("Piräus");
  });

  await person.type(name, " Grand Olympian");
  changeElsewhere("Samos");

  expect(name).toHaveValue("Metaxa 12 Stars Grand Olympian");
  expect(screen.getByRole("textbox", { name: "Region" })).toHaveValue("Piräus");
});
