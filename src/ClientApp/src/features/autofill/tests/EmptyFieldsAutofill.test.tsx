import { screen, waitFor } from "@testing-library/react";
import { delay, http } from "msw";
import { afterEach, expect, test } from "vitest";
import { goOffline, needsConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { forgetAutofill, useAutofill } from "../autofill";
import { aSuggestion, anAllowance, autofillHandlers } from "../autofillHandlers";
import { EmptyFieldsAutofill } from "../EmptyFieldsAutofill";

const key = "0123456789abcdef0123456789abcdef";
const backKey = "00112233445566778899aabbccddeeff";

afterEach(forgetAutofill);

function Flow() {
  const flow = useAutofill();
  return <p>Ablauf: {flow.status}</p>;
}

function renderControl(photos: string[] = [key]) {
  return renderWithProviders(
    <>
      <EmptyFieldsAutofill photos={photos} />
      <Flow />
    </>,
  );
}

const fillButton = () => screen.findByRole("button", { name: "Leere Felder automatisch ausfüllen" });

test("the button shows the Allowance left and that it overwrites nothing", async () => {
  server.use(autofillHandlers.allowance());
  renderControl();

  await waitFor(async () => {
    expect(await fillButton()).toHaveAccessibleDescription("Noch 27 von 30 im November · überschreibt nichts");
  });
  expect(await fillButton()).toBeEnabled();
});

test("a Bottle without a photo cannot be filled, and the button says why", async () => {
  server.use(autofillHandlers.allowance());
  renderControl([]);

  expect(await fillButton()).toHaveAttribute("aria-disabled", "true");
  expect(await fillButton()).toHaveAccessibleDescription("Dafür braucht die Flasche ein Foto. Füge unten eins hinzu.");
});

test("tapping the button reads the stored photo, without an upload, and shows the result", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.allowance(), autofillHandlers.suggests(aSuggestion(), received));
  const { person } = renderControl();

  await person.click(await fillButton());

  expect(await screen.findByText("Automatisch ausgefüllt")).toBeVisible();
  expect(screen.getByText("Ablauf: suggested")).toBeVisible();
  expect(received).toEqual([{ photos: [key] }]);
  expect(await screen.findByText("Noch 26 von 30 im November")).toBeVisible();
});

test("tapping the button reads all of the Bottle's photos in one Autofill", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.allowance(), autofillHandlers.suggests(aSuggestion(), received));
  const { person } = renderControl([key, backKey]);

  await person.click(await fillButton());

  expect(await screen.findByText("Automatisch ausgefüllt")).toBeVisible();
  expect(received).toEqual([{ photos: [key, backKey] }]);
});

test("the button waits while Autofill reads", async () => {
  server.use(
    autofillHandlers.allowance(),
    http.post("*/api/autofill", () => delay("infinite")),
  );
  const { person } = renderControl();

  await person.click(await fillButton());

  expect(await fillButton()).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByText("Ablauf: reading")).toBeVisible();
});

test("a failed reading shows the same failure as on a new Bottle and is tried again with the same photos", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.allowance(), autofillHandlers.refuses("autofill.reading-failed", 503));
  const { person } = renderControl([key, backKey]);
  await person.click(await fillButton());
  expect(await screen.findByText("Automatisch ausfüllen hat gerade nicht geklappt.")).toBeVisible();
  server.use(autofillHandlers.suggests(aSuggestion(), received));

  await person.click(screen.getByRole("button", { name: "Erneut versuchen" }));

  expect(await screen.findByText("Automatisch ausgefüllt")).toBeVisible();
  expect(received).toEqual([{ photos: [key, backKey] }]);
});

test("a used-up Allowance disables the button and says when it comes back", async () => {
  server.use(autofillHandlers.allowance(anAllowance({ remaining: 0 })));
  renderControl();

  await waitFor(async () => {
    expect(await fillButton()).toHaveAttribute("aria-disabled", "true");
  });
  expect(await fillButton()).toHaveAccessibleDescription(
    "Autofill-Kontingent für November aufgebraucht – ab 1. Dezember wieder verfügbar.",
  );
});

test("offline the button waits for a connection and says so", async () => {
  server.use(autofillHandlers.allowance());
  renderControl();
  await waitFor(async () => {
    expect(await fillButton()).toHaveAccessibleDescription(/Noch 27 von 30/u);
  });

  goOffline();

  expect(offlineStateOf(await fillButton())).toEqual({
    disabled: "true",
    hints: ["Noch 27 von 30 im November · überschreibt nichts", needsConnection],
  });
});

test("a Budget used up for everyone shows the same message as on a new Bottle", async () => {
  server.use(autofillHandlers.allowance(), autofillHandlers.refuses("autofill.budget-used-up", 409));
  const { person } = renderControl();

  await person.click(await fillButton());

  expect(
    await screen.findByText(
      "Autofill-Budget aller Besitzer für November aufgebraucht – ab 1. Dezember wieder verfügbar. Dein eigenes Kontingent bleibt unberührt. Du kannst die Flasche von Hand anlegen.",
    ),
  ).toBeVisible();
});
