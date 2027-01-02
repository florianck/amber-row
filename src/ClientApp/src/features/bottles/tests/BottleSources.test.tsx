import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import type { Bottle, BottleProof } from "../../../apiClient/generated/data-contracts";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { renderBottlePage } from "./bottlePage";

function proof(field: BottleProof["field"], overrides: Partial<BottleProof> = {}): BottleProof {
  return { field, kind: "label", noAgeStatement: false, evidence: [], readOn: null, ...overrides };
}

function fromTheWeb(
  field: BottleProof["field"],
  url = "https://www.masterofmalt.com/metaxa",
  quote = "A palate of orange peel and dried fruit with a long oaky close",
): BottleProof {
  return proof(field, { kind: "web", evidence: [{ quote, url }], readOn: "2027-01-01" });
}

function renderBottle(overrides: Partial<Bottle>) {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1", ...overrides })));
  return renderBottlePage();
}

async function openSources(overrides: Partial<Bottle>) {
  const page = renderBottle(overrides);
  await page.person.click(await screen.findByRole("button", { name: "Quellen anzeigen" }));
  return { ...page, sheet: await screen.findByRole("dialog", { name: "Quellen" }) };
}

const row = (sheet: HTMLElement, field: string) => within(sheet).getByRole("listitem", { name: field });

test("without a Proof the page offers no sources", async () => {
  renderBottle({ proofs: [] });

  expect(await screen.findByRole("heading", { level: 1 })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Quellen anzeigen" })).toBeNull();
});

test("a Bottle kept on the device before Proofs existed has no sources and still shows", async () => {
  const { proofs, ...kept } = aBottle({ id: "b1", cabinetId: "c1" });
  expect(proofs).toEqual([]);
  server.use(http.get("*/api/bottles/b1", () => HttpResponse.json(kept)));
  renderBottlePage();

  expect(await screen.findByRole("heading", { level: 1 })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Quellen anzeigen" })).toBeNull();
});

test("the sheet lists every field with a value in form order and counts what proves them", async () => {
  const { sheet } = await openSources({
    proofs: [proof("name"), fromTheWeb("producer"), proof("style", { kind: "own-entry" })],
  });

  expect(within(sheet).getByText("Metaxa 12 Stars", { selector: "[data-slot=subject]" })).toBeVisible();
  expect(sheet).toHaveTextContent("2 belegt · 1 eigene Eingabe · 10 ohne Beleg");
  expect(
    within(sheet)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual([
    "Name",
    "Hersteller",
    "Spirituosenart",
    "Stil",
    "Land",
    "Region",
    "Alter",
    "Alkohol",
    "Inhalt",
    "Beschreibung",
    "Nase",
    "Gaumen",
    "Abgang",
  ]);
  expect(row(sheet, "Spirituosenart")).toHaveTextContent("Brandy & Cognac");
  expect(row(sheet, "Land")).toHaveTextContent("Griechenland");
  expect(row(sheet, "Alter")).toHaveTextContent("12 Jahre");
  expect(row(sheet, "Alkohol")).toHaveTextContent("40 %");
  expect(row(sheet, "Inhalt")).toHaveTextContent("700 ml");
});

test("a count of nothing is left out, and empty fields are not listed", async () => {
  const { sheet } = await openSources({
    producer: null,
    style: null,
    country: null,
    region: null,
    ageInYears: null,
    alcoholByVolume: null,
    volumeInMillilitres: null,
    texts: [],
    proofs: [proof("name"), proof("spirit-category")],
  });

  expect(within(sheet).getByText("2 belegt")).toBeVisible();
  expect(within(sheet).getAllByRole("listitem")).toHaveLength(2);
});

test("each kind of source says what it is", async () => {
  const { sheet } = await openSources({
    proofs: [
      proof("alcohol-by-volume", { evidence: [{ quote: "40% vol", url: null }] }),
      proof("volume-in-millilitres"),
      proof("style", { kind: "own-entry" }),
      fromTheWeb("palate"),
    ],
  });

  expect(row(sheet, "Alkohol")).toHaveTextContent("Auf dem Etikett");
  expect(within(row(sheet, "Alkohol")).getByText("„40% vol“").tagName).toBe("SPAN");
  expect(row(sheet, "Inhalt")).toHaveTextContent("Auf dem Etikett");
  expect(row(sheet, "Stil")).toHaveTextContent("Eigene Eingabe");
  expect(row(sheet, "Region")).toHaveTextContent("Ohne Beleg (von früher)");
  const palate = row(sheet, "Gaumen");
  expect(palate.querySelector("blockquote")).toHaveTextContent(
    "„A palate of orange peel and dried fruit with a long oaky close“",
  );
  expect(palate).toHaveTextContent("masterofmalt.com · 1. Jan. 2027");
});

test("a web source links to the quote in a new tab without telling the site where from", async () => {
  const { sheet } = await openSources({ proofs: [fromTheWeb("palate")] });

  const link = within(sheet).getByRole("link", { name: "Quelle für Gaumen bei masterofmalt.com öffnen" });
  expect(link).toHaveAttribute(
    "href",
    "https://www.masterofmalt.com/metaxa#:~:text=A%20palate%20of,long%20oaky%20close",
  );
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  expect(link).toHaveAccessibleDescription(/orange peel and dried fruit/u);
});

test("a short quote is jumped to as a whole, its dashes encoded, behind an anchor the address already has", async () => {
  const { sheet } = await openSources({
    proofs: [fromTheWeb("nose", "https://whisky.de/a#b", "Rauch-Noten, sanft")],
  });

  expect(within(sheet).getByRole("link")).toHaveAttribute(
    "href",
    "https://whisky.de/a#b:~:text=Rauch%2DNoten%2C%20sanft",
  );
});

test("two quotes of one value are two sources", async () => {
  const nose = fromTheWeb("nose", "https://whisky.de/x", "Honig und Rosen");
  nose.evidence.push({ quote: "Raisins and honey", url: "https://example.org/y" });
  const { sheet } = await openSources({ proofs: [nose] });

  expect(within(row(sheet, "Nase")).getAllByRole("link")).toHaveLength(2);
});

test.each([
  ["javascript:alert(1)", "Unbekannte Adresse"],
  ["http://insecure.example/page", "insecure.example"],
  ["not an address", "Unbekannte Adresse"],
])("an address that is not https, like %s, is never a link", async (url, shown) => {
  const { sheet } = await openSources({ proofs: [fromTheWeb("nose", url)] });

  expect(within(sheet).queryByRole("link")).toBeNull();
  expect(row(sheet, "Nase")).toHaveTextContent(shown);
});

test("markup in a quote is shown as text", async () => {
  const quote = '<img src=x onerror="alert(1)"> <b>bold</b>';
  const { sheet } = await openSources({ proofs: [fromTheWeb("nose", "https://whisky.de/x", quote)] });

  expect(within(sheet).getByText(`„${quote}“`)).toBeVisible();
  expect(sheet.querySelector("img, b")).toBeNull();
});

test("an age the sources prove absent is listed as such", async () => {
  const { sheet } = await openSources({
    ageInYears: null,
    proofs: [proof("age-in-years", { noAgeStatement: true })],
  });

  expect(row(sheet, "Alter")).toHaveTextContent("Keine Altersangabe");
  expect(row(sheet, "Alter")).toHaveTextContent("Auf dem Etikett");
});

test("closing the sheet returns to the Bottle and to the button that opened it", async () => {
  const { sheet, person } = await openSources({ proofs: [proof("name")] });

  await person.click(within(sheet).getByRole("button", { name: "Quellen schließen" }));

  await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
  await expect.poll(() => document.activeElement).toBe(screen.getByRole("button", { name: "Quellen anzeigen" }));
});

test("going back closes the sheet and stays on the Bottle", async () => {
  const { router } = await openSources({ proofs: [proof("name")] });

  router.history.back();

  await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
});

test.each([
  [[proof("name"), proof("spirit-category")], "2 belegt"],
  [[proof("name", { kind: "own-entry" }), proof("spirit-category", { kind: "own-entry" })], "2 eigene Eingaben"],
] satisfies [BottleProof[], string][])("the header says nothing but %#", async (proofs, counts) => {
  const { sheet } = await openSources({
    producer: null,
    style: null,
    country: null,
    region: null,
    ageInYears: null,
    alcoholByVolume: null,
    volumeInMillilitres: null,
    texts: [],
    proofs,
  });

  expect(sheet).toHaveAccessibleDescription(`Metaxa 12 Stars ${counts}`);
});

test("a header with every count separates them once and ends without a separator", async () => {
  const { sheet } = await openSources({ proofs: [proof("name"), proof("style", { kind: "own-entry" })] });

  expect(sheet).toHaveAccessibleDescription("Metaxa 12 Stars 1 belegt\u00A0· 1 eigene Eingabe\u00A0· 11 ohne Beleg");
});

test("a source line says no more than it knows", async () => {
  const undated = { ...fromTheWeb("nose", "https://whisky.de/x", "Honig"), readOn: null };
  const { sheet } = await openSources({
    proofs: [
      proof("alcohol-by-volume", { evidence: [{ quote: "40% vol", url: null }] }),
      proof("volume-in-millilitres"),
      undated,
      fromTheWeb("palate", "http://whisky.de/y", "Feige"),
    ],
  });

  expect(row(sheet, "Alkohol").textContent).toBe("Alkohol40 %▣Auf dem Etikett · „40% vol“");
  expect(row(sheet, "Inhalt").textContent).toBe("Inhalt700 ml▣Auf dem Etikett");
  expect(row(sheet, "Nase").textContent).toBe("NaseHonig, Rosenblätter, Rosinen„Honig“whisky.de↗");
  expect(row(sheet, "Gaumen").textContent).toBe(
    "GaumenWeich, Karamell, Eiche, Muskat„Feige“whisky.de\u00A0· 1. Jan. 2027",
  );
  expect(row(sheet, "Gaumen").querySelector("a")).toBeNull();
});
