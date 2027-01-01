import { act, screen } from "@testing-library/react";
import { delay, http } from "msw";
import { afterEach, expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { followNewBottlePhotos, forgetAutofill } from "../autofill";
import { aSuggestion, anAllowance, autofillHandlers, suggestedFields } from "../autofillHandlers";
import { AutofillPanel } from "../AutofillPanel";
import { aPhotoWatch, stored, uploading } from "./photoWatch";

const key = "0123456789abcdef0123456789abcdef";

afterEach(forgetAutofill);

function renderPanel(photos = aPhotoWatch([stored("front", key)])) {
  const queryClient = createTestQueryClient();
  followNewBottlePhotos({ watch: photos.watch, queryClient });
  return { photos, ...renderWithProviders(<AutofillPanel />, { queryClient }) };
}

const panel = () => screen.findByRole("region", { name: "Automatisch ausfüllen" });

test("without a photo there is no panel", async () => {
  server.use(autofillHandlers.allowance());
  renderPanel(aPhotoWatch());

  await act(() => Promise.resolve());

  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});

test("while the photo uploads the panel is busy", async () => {
  server.use(autofillHandlers.allowance());
  renderPanel(aPhotoWatch([uploading("front")]));

  expect(await panel()).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText("Wird automatisch ausgefüllt …")).toBeVisible();
  expect(screen.getByText("Foto wird hochgeladen …")).toBeVisible();
  expect(await screen.findByText("Noch 27 von 30 im November")).toBeVisible();
});

test("while Claude reads the label the panel says what it is reading and that the form waits", async () => {
  server.use(
    autofillHandlers.allowance(),
    http.post("*/api/autofill", () => delay("infinite")),
  );
  renderPanel();

  expect(await screen.findByText("Etikett wird gelesen …")).toBeInTheDocument();
  expect(screen.getByText("Die Felder sind gesperrt, bis alles ausgefüllt ist.")).toBeInTheDocument();
});

test("a suggestion asks the Owner to check the marked fields and shows what is left", async () => {
  server.use(autofillHandlers.allowance(), autofillHandlers.suggests(aSuggestion()));
  renderPanel();

  expect(await screen.findByText("Automatisch ausgefüllt")).toBeVisible();
  expect(screen.getByText("6 Angaben erkannt – prüfe die markierten Felder.")).toBeVisible();
  expect(await screen.findByText("Noch 26 von 30 im November")).toBeVisible();
  expect(await panel()).toHaveAttribute("aria-busy", "false");
});

test("three or fewer left are shown in the warning colour", async () => {
  const threeLeft = anAllowance({ remaining: 3, month: "2026-12" });
  server.use(autofillHandlers.allowance(threeLeft), autofillHandlers.suggests(aSuggestion({ allowance: threeLeft })));
  renderPanel();

  expect(await screen.findByText("Noch 3 von 30 im Dezember")).toHaveAttribute("data-few", "true");
});

test("four left are not a warning yet", async () => {
  server.use(autofillHandlers.allowance(anAllowance({ remaining: 4 })));
  renderPanel(aPhotoWatch([uploading("front")]));

  expect(await screen.findByText("Noch 4 von 30 im November")).toHaveAttribute("data-few", "false");
});

test("a photo without a spirit says so", async () => {
  server.use(autofillHandlers.allowance(), autofillHandlers.suggests(aSuggestion({ recognised: false })));
  renderPanel();

  expect(await screen.findByText("Auf dem Foto wurde keine Spirituose erkannt.")).toBeVisible();
  expect(screen.getByText("Nimm ein neues Foto auf oder trage die Flasche von Hand ein.")).toBeVisible();
});

test("a failure costs nothing and can be tried again", async () => {
  server.use(autofillHandlers.allowance(), autofillHandlers.refuses("autofill.reading-failed", 503));
  const { person } = renderPanel();

  expect(await screen.findByText("Automatisch ausfüllen hat gerade nicht geklappt.")).toBeVisible();
  expect(screen.getByText("Dein Kontingent bleibt unberührt.")).toBeVisible();
  server.use(autofillHandlers.suggests());
  await person.click(screen.getByRole("button", { name: "Erneut versuchen" }));

  expect(await screen.findByText("Automatisch ausgefüllt")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Erneut versuchen" })).not.toBeInTheDocument();
});

test("a single recognised detail is counted in the singular", async () => {
  server.use(
    autofillHandlers.allowance(),
    autofillHandlers.suggests(
      aSuggestion({ fields: suggestedFields({ name: { value: "Metaxa 12 Stars", source: "label", quote: null } }) }),
    ),
  );
  renderPanel();

  expect(await screen.findByText("1 Angabe erkannt – prüfe die markierten Felder.")).toBeVisible();
});

test("a used-up Allowance names the month and when it comes back", async () => {
  server.use(
    autofillHandlers.allowance(anAllowance({ remaining: 0, month: "2026-12" })),
    autofillHandlers.refuses("autofill.allowance-used-up", 409),
  );
  renderPanel();

  expect(
    await screen.findByText(
      "Autofill-Kontingent für Dezember aufgebraucht – ab 1. Januar wieder verfügbar. Du kannst die Flasche von Hand anlegen.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/^Noch/u)).not.toBeInTheDocument();
});

test("a used-up Budget says it is not the Owner's own Allowance", async () => {
  server.use(
    autofillHandlers.allowance(anAllowance({ remaining: 12, month: "2026-12" })),
    autofillHandlers.refuses("autofill.budget-used-up", 409),
  );
  renderPanel();

  expect(
    await screen.findByText(
      "Autofill-Budget aller Besitzer für Dezember aufgebraucht – ab 1. Januar wieder verfügbar. Dein eigenes Kontingent bleibt unberührt. Du kannst die Flasche von Hand anlegen.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/^Noch/u)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Erneut versuchen" })).not.toBeInTheDocument();
});
