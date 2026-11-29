import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { SignUpPage } from "../SignUpPage";
import { aRegistration, anOwner, authHandlers } from "../authHandlers";

const recoveryCode = "7KQ2M-X9D4P-HT3VW-R8N6B";

async function fillIn(person: ReturnType<typeof renderWithProviders>["person"], fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) {
    await person.type(await screen.findByLabelText(label, { selector: "input" }), value);
  }
  await person.click(screen.getByRole("button", { name: "Konto erstellen" }));
}

const valid = { Einrichtungscode: "the bootstrap code", Benutzername: "florian", Passwort: "correct horse battery" };

test("every field explains its rules and what is wrong with it", async () => {
  const { person } = renderWithProviders(<SignUpPage />);

  await fillIn(person, { Benutzername: "fl", Passwort: "too short" });

  expect(screen.getByLabelText("Einrichtungscode", { selector: "input" })).toHaveAccessibleDescription(
    /Gib den Einrichtungscode ein\./u,
  );
  expect(screen.getByLabelText("Benutzername", { selector: "input" })).toHaveAccessibleDescription(
    /^3 bis 32 Zeichen.*Nur 3 bis 32 Zeichen/u,
  );
  expect(screen.getByLabelText("Passwort", { selector: "input" })).toHaveAccessibleDescription(
    "Mindestens 12 Zeichen. Das Passwort braucht mindestens 12 Zeichen.",
  );
});

test("the registration sends the trimmed username and code with the password as typed", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/auth/register", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(aRegistration());
    }),
    authHandlers.signedIn(),
  );
  const { person } = renderWithProviders(<SignUpPage />);

  await fillIn(person, { Einrichtungscode: " code ", Benutzername: " florian ", Passwort: " correct horse " });

  await screen.findByText(recoveryCode);
  expect(sent).toEqual({ bootstrapCode: "code", username: "florian", password: " correct horse " });
});

test.each([
  ["auth.bootstrap-code-wrong", "Dieser Einrichtungscode stimmt nicht."],
  ["auth.bootstrap-closed", "Amber Row ist schon eingerichtet. Ein neues Konto gibt es nur mit einer Einladung."],
  ["auth.something-new", "Das hat nicht geklappt. Versuch es bitte noch einmal."],
])("a refused registration (%s) says why", async (code, message) => {
  server.use(authHandlers.refusesRegistration(code));
  const { person } = renderWithProviders(<SignUpPage />);

  await fillIn(person, valid);

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

test("after registering, the recovery code is shown once and must be confirmed before going on", async () => {
  server.use(authHandlers.registers(aRegistration({ recoveryCode })), authHandlers.signedIn(anOwner()));
  const { person, router } = renderWithProviders(<SignUpPage />, { path: "/sign-up" });

  await fillIn(person, valid);

  expect(await screen.findByRole("heading", { name: "Dein Wiederherstellungscode" })).toHaveFocus();
  expect(screen.getByText(recoveryCode)).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Weiter" }));
  expect(screen.getByText("Bestätige bitte, dass du den Code aufbewahrt hast.")).toBeVisible();
  expect(router.state.location.pathname).toBe("/sign-up");

  await person.click(screen.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }));
  await person.click(screen.getByRole("button", { name: "Weiter" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
});

test("the recovery code can be copied", async () => {
  server.use(authHandlers.registers(aRegistration({ recoveryCode })), authHandlers.signedIn());
  const { person } = renderWithProviders(<SignUpPage />);
  await fillIn(person, valid);

  await person.click(await screen.findByRole("button", { name: "Code kopieren" }));

  expect(await screen.findByRole("button", { name: "Kopiert" })).toBeVisible();
  await expect(navigator.clipboard.readText()).resolves.toBe(recoveryCode);
});
