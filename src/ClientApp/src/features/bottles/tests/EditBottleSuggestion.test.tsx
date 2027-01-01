import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { suggestedFields } from "../../autofill/autofillHandlers";
import { renderEdit, save, startReading, suggest } from "./editBottlePage";

const lagavulin = suggestedFields({
  name: { value: "Lagavulin 16", source: "label", quote: null },
  producer: { value: "Lagavulin", source: "label", quote: null },
  spiritCategory: { value: "whisky", source: "label", quote: null },
  style: { value: "Single Malt", source: "model-knowledge", quote: null },
  region: { value: "Islay", source: "label", quote: null },
  volumeInMillilitres: { value: 700, source: "label", quote: null },
  palate: { value: "Rauchig, Seetang", source: "model-knowledge", quote: null },
});

const textbox = (name: string) => screen.getByRole("textbox", { name });

const olderBottle = {
  producer: null,
  region: null,
  volumeInMillilitres: null,
  texts: [
    {
      language: "de",
      description: "Mein Lieblingsbrandy.",
      nose: null,
      palate: null,
      finish: null,
    },
  ],
};

test("the edit page shows the Autofill control it is given", async () => {
  renderEdit();

  expect(await screen.findByText("Autofill-Knopf")).toBeVisible();
});

test("a suggestion fills only the empty fields and marks them, and leaves the Owner's values alone", async () => {
  renderEdit(olderBottle);
  await screen.findByRole("textbox", { name: "Name" });

  suggest(lagavulin);

  expect(textbox("Name")).toHaveValue("Metaxa 12 Stars");
  expect(textbox("Name")).not.toHaveAccessibleDescription(/Vorschlag|Ergänzt|Nicht erkannt/u);
  expect(textbox("Stil")).toHaveValue("Amber Spirit");
  expect(textbox("Stil")).not.toHaveAccessibleDescription(/Vorschlag|Ergänzt|Nicht erkannt/u);
  expect(textbox("Beschreibung")).toHaveValue("Mein Lieblingsbrandy.");
  expect(screen.getByRole("button", { name: "Spirituosenart Brandy & Cognac" })).not.toHaveAccessibleDescription(
    /Vorschlag|Ergänzt|Nicht erkannt/u,
  );
  expect(textbox("Hersteller oder Brennerei")).toHaveValue("Lagavulin");
  expect(textbox("Hersteller oder Brennerei")).toHaveAccessibleDescription("Vorschlag");
  expect(textbox("Region")).toHaveValue("Islay");
  expect(textbox("Inhalt (ml)")).toHaveValue("700");
  expect(textbox("Gaumen")).toHaveValue("Rauchig, Seetang");
  expect(textbox("Gaumen")).toHaveAccessibleDescription("Ergänzt – bitte prüfen");
  expect(textbox("Nase")).toHaveValue("");
  expect(textbox("Nase")).toHaveAccessibleDescription("Nicht erkannt");
});

test("a field the Owner clears first gets the new suggestion", async () => {
  const { person } = renderEdit(olderBottle);
  await person.clear(await screen.findByRole("textbox", { name: "Stil" }));

  suggest(lagavulin);

  expect(textbox("Stil")).toHaveValue("Single Malt");
  expect(textbox("Stil")).toHaveAccessibleDescription("Ergänzt – bitte prüfen");
  expect(textbox("Name")).toHaveValue("Metaxa 12 Stars");
});

test("a field the Owner types into while Autofill reads is kept", async () => {
  const { person } = renderEdit(olderBottle);
  await person.type(await screen.findByRole("textbox", { name: "Region" }), "Speyside");

  suggest(lagavulin);

  expect(textbox("Region")).toHaveValue("Speyside");
  expect(textbox("Region")).not.toHaveAccessibleDescription(/Vorschlag|Ergänzt|Nicht erkannt/u);
});

test("the filled fields are saved with the Owner's own values", async () => {
  const { person, received } = renderEdit(olderBottle);
  await screen.findByRole("textbox", { name: "Name" });
  suggest(lagavulin);

  await person.click(save());

  await waitFor(() => {
    expect(received).toHaveLength(1);
  });
  expect(received[0]).toMatchObject({
    details: {
      name: "Metaxa 12 Stars",
      producer: "Lagavulin",
      spiritCategory: "brandy-and-cognac",
      region: "Islay",
      volumeInMillilitres: 700,
      texts: [
        {
          language: "de",
          description: "Mein Lieblingsbrandy.",
          nose: null,
          palate: "Rauchig, Seetang",
        },
      ],
    },
  });
});

test("while Autofill reads the label, the Owner can neither change the Bottle nor save it", async () => {
  renderEdit(olderBottle);
  await screen.findByRole("textbox", { name: "Name" });

  startReading();

  expect(textbox("Beschreibung")).toBeDisabled();
  expect(screen.getByRole("switch", { name: "Auf der Karte zeigen" })).toHaveAttribute("aria-disabled", "true");
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(save()).toHaveAccessibleDescription("Speichern geht, sobald alles ausgefüllt ist.");
  expect(await screen.findByText("Autofill-Knopf")).toBeVisible();

  suggest(lagavulin);

  expect(textbox("Beschreibung")).toBeEnabled();
  expect(save()).toHaveAttribute("aria-disabled", "false");
});

test("while Autofill reads the label, only the empty fields say they will be filled", async () => {
  renderEdit(olderBottle);
  await screen.findByRole("textbox", { name: "Name" });

  startReading();

  expect(textbox("Hersteller oder Brennerei")).toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(textbox("Name")).not.toHaveAccessibleDescription("Wird ausgefüllt …");
  expect(textbox("Beschreibung")).not.toHaveAccessibleDescription("Wird ausgefüllt …");
});
