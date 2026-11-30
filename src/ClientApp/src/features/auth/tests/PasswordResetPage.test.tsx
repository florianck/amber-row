import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { PasswordResetPage } from "../PasswordResetPage";
import { authHandlers } from "../authHandlers";

const newRecoveryCode = "Q4ZT8-2MHXK-9VB3D-W6NRF";

async function fillIn(person: ReturnType<typeof renderWithProviders>["person"], fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) {
    await person.type(await screen.findByLabelText(label, { selector: "input" }), value);
  }
  await person.click(screen.getByRole("button", { name: "Passwort zurücksetzen" }));
}

const valid = {
  Benutzername: "florian",
  Wiederherstellungscode: "7KQ2M-X9D4P-HT3VW-R8N6B",
  "Neues Passwort": "a brand new password",
};

test("the page explains the reset and leads back to signing in", async () => {
  renderWithProviders(<PasswordResetPage />, { path: "/password-reset" });

  expect(await screen.findByRole("heading", { level: 1, name: "Passwort zurücksetzen" })).toBeVisible();
  expect(screen.getByText("Passwort vergessen?")).toBeVisible();
  expect(screen.getByText("Neues Passwort setzen.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Passwort anzeigen" })).toBeVisible();
  expect(screen.getByText(/den Wiederherstellungscode, den du beim Erstellen deines Kontos/u)).toBeVisible();
  expect(screen.getByLabelText("Wiederherstellungscode", { selector: "input" })).toHaveAccessibleDescription(
    "Vier Gruppen aus je fünf Zeichen, zum Beispiel 7KQ2M-X9D4P-HT3VW-R8N6B.",
  );
  expect(screen.getByLabelText("Neues Passwort", { selector: "input" })).toHaveAccessibleDescription(
    "Mindestens 12 Zeichen.",
  );
  expect(screen.getByText("Passwort wieder eingefallen?")).toBeVisible();
  expect(screen.getByRole("link", { name: "Anmelden" })).toHaveAttribute("href", "/sign-in");
});

test("an empty form names every missing field", async () => {
  const { person } = renderWithProviders(<PasswordResetPage />);

  await person.click(await screen.findByRole("button", { name: "Passwort zurücksetzen" }));

  expect(screen.getByText("Gib einen Benutzernamen ein.")).toBeVisible();
  expect(screen.getByText("Gib deinen Wiederherstellungscode ein.")).toBeVisible();
  expect(screen.getByText("Gib ein Passwort ein.")).toBeVisible();
});

test("a new password that is too short is refused before it is sent", async () => {
  const { person } = renderWithProviders(<PasswordResetPage />);

  await fillIn(person, { ...valid, "Neues Passwort": "too short" });

  expect(screen.getByLabelText("Neues Passwort", { selector: "input" })).toHaveAccessibleDescription(
    "Mindestens 12 Zeichen. Das Passwort braucht mindestens 12 Zeichen.",
  );
});

test("the reset sends the trimmed username and code with the new password as typed", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/auth/password-reset", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({ recoveryCode: newRecoveryCode });
    }),
  );
  const { person } = renderWithProviders(<PasswordResetPage />);

  await fillIn(person, {
    Benutzername: " florian ",
    Wiederherstellungscode: " 7kq2m-x9d4p-ht3vw-r8n6b ",
    "Neues Passwort": " a brand new password ",
  });

  await screen.findByText(newRecoveryCode);
  expect(sent).toEqual({
    username: "florian",
    recoveryCode: "7kq2m-x9d4p-ht3vw-r8n6b",
    newPassword: " a brand new password ",
  });
});

test("while the password is reset, the button says so", async () => {
  server.use(http.post("*/api/auth/password-reset", () => delay("infinite")));
  const { person } = renderWithProviders(<PasswordResetPage />);

  await fillIn(person, valid);

  expect(await screen.findByRole("button", { name: "Wird zurückgesetzt …" })).toHaveAttribute("aria-disabled", "true");
});

test.each([
  ["auth.recovery-code-wrong", 401, "Benutzername oder Wiederherstellungscode stimmt nicht."],
  ["auth.password-too-short", 400, "Das Passwort braucht mindestens 12 Zeichen."],
  ["auth.something-new", 500, "Das hat nicht geklappt. Versuch es bitte noch einmal."],
])("a refused reset (%s) says why", async (code, status, message) => {
  server.use(authHandlers.refusesPasswordReset(code, status));
  const { person, router } = renderWithProviders(<PasswordResetPage />, { path: "/password-reset" });

  await fillIn(person, valid);

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(router.state.location.pathname).toBe("/password-reset");
});

test("after the reset, the new recovery code is shown once and confirmed before signing in", async () => {
  server.use(authHandlers.resetsPassword(newRecoveryCode));
  const { person, router } = renderWithProviders(<PasswordResetPage />, { path: "/password-reset" });

  await fillIn(person, valid);

  expect(await screen.findByRole("heading", { name: "Dein neuer Wiederherstellungscode" })).toHaveFocus();
  expect(screen.getByText(newRecoveryCode)).toBeVisible();
  expect(screen.getByText("Nur dieses eine Mal")).toBeVisible();
  expect(
    screen.getByText(/Dein Passwort ist geändert\. Dein alter Wiederherstellungscode gilt nicht mehr/u),
  ).toBeVisible();
  expect(screen.getByText(/Amber Row zeigt ihn dir nie wieder/u)).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Weiter zur Anmeldung" }));
  expect(screen.getByText("Bestätige bitte, dass du den Code aufbewahrt hast.")).toBeVisible();
  expect(router.state.location.pathname).toBe("/password-reset");

  await person.click(screen.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }));
  await person.click(screen.getByRole("button", { name: "Weiter zur Anmeldung" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/sign-in");
  });
});
