import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { SignUpPage } from "../SignUpPage";
import { aRegistration, anInvitationLookup, anOwner, authHandlers } from "../authHandlers";

const recoveryCode = "7KQ2M-X9D4P-HT3VW-R8N6B";

async function fillIn(person: ReturnType<typeof renderWithProviders>["person"], fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) {
    await person.type(await screen.findByLabelText(label, { selector: "input" }), value);
  }
  await person.click(screen.getByRole("button", { name: "Konto erstellen" }));
}

const valid = { Einrichtungscode: "the bootstrap code", Benutzername: "florian", Passwort: "correct horse battery" };

test("the page welcomes the Operator and points Owners with an account to signing in", async () => {
  renderWithProviders(<SignUpPage />);

  expect(await screen.findByRole("heading", { level: 1, name: "Konto erstellen" })).toBeVisible();
  expect(screen.getByText("Willkommen")).toBeVisible();
  expect(screen.getByText("Deine Bar, schön sortiert.")).toBeVisible();
  expect(screen.getByLabelText("Einrichtungscode", { selector: "input" })).toHaveAccessibleDescription(
    "Steht in der Konfiguration von Amber Row und gilt nur für das allererste Konto.",
  );
  expect(screen.getByText("Schon ein Konto?")).toBeVisible();
  expect(screen.getByRole("link", { name: "Anmelden" })).toHaveAttribute("href", "/sign-in");
});

test("an empty form names every missing field", async () => {
  const { person } = renderWithProviders(<SignUpPage />);

  await person.click(await screen.findByRole("button", { name: "Konto erstellen" }));

  expect(screen.getByText("Gib den Einrichtungscode ein.")).toBeVisible();
  expect(screen.getByText("Gib einen Benutzernamen ein.")).toBeVisible();
  expect(screen.getByText("Gib ein Passwort ein.")).toBeVisible();
});

test.each(["a@florian", "florian@", "florian 2"])("the username %j is refused before it is sent", async (username) => {
  const { person } = renderWithProviders(<SignUpPage />);

  await fillIn(person, { ...valid, Benutzername: username });

  expect(screen.getByText("Nur 3 bis 32 Zeichen: Buchstaben, Ziffern, Punkt, Binde- oder Unterstrich.")).toBeVisible();
});

test("a username with digits and a password of exactly 12 characters are fine", async () => {
  server.use(authHandlers.registers(), authHandlers.signedIn());
  const { person } = renderWithProviders(<SignUpPage />);

  await fillIn(person, { ...valid, Benutzername: "niko_2026", Passwort: "twelve chars" });

  expect(await screen.findByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
});

test("while the account is created, the button says so", async () => {
  server.use(http.post("*/api/auth/register", () => delay("infinite")));
  const { person } = renderWithProviders(<SignUpPage />);

  await fillIn(person, valid);

  expect(await screen.findByRole("button", { name: "Konto wird erstellt …" })).toHaveAttribute("aria-disabled", "true");
});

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
  expect(screen.getByText("Nur dieses eine Mal")).toBeVisible();
  expect(screen.getByText(/Amber Row zeigt ihn dir nie wieder/u)).toBeVisible();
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

const invited = { Benutzername: "anna", Passwort: "correct horse battery" };

test("with an Invitation the page welcomes the invited friend and asks for no bootstrap code", async () => {
  renderWithProviders(<SignUpPage invitation="the-token" />);

  expect(await screen.findByText("Du bist eingeladen")).toBeVisible();
  expect(screen.getByText("Deine Bar, schön sortiert.")).toBeVisible();
  expect(screen.queryByLabelText("Einrichtungscode", { selector: "input" })).toBeNull();
});

test("with a Cabinet Invitation the page names who invites into which Cabinet", async () => {
  server.use(authHandlers.looksUpInvitation(anInvitationLookup({ sender: "anna", cabinetName: "Büro" })));
  renderWithProviders(<SignUpPage invitation="the-token" />);

  expect(await screen.findByText("anna lädt dich in den Barschrank „Büro“ ein")).toBeVisible();
  expect(screen.getByText("Du bist eingeladen")).toBeVisible();
  expect(screen.queryByLabelText("Einrichtungscode", { selector: "input" })).toBeNull();
  expect(screen.getByRole("link", { name: "Anmelden" })).toHaveAttribute("href", "/sign-in?invitation=the-token");
});

test("with a plain Invitation the page names no Cabinet", async () => {
  server.use(authHandlers.looksUpInvitation(anInvitationLookup({ cabinetName: null })));
  renderWithProviders(<SignUpPage invitation="the-token" />);

  expect(await screen.findByText("Du bist eingeladen")).toBeVisible();
  await expect(screen.findByText(/lädt dich/u)).rejects.toThrow("Unable to find an element");
});

test("with an Invitation the registration sends its token", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/auth/register", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(aRegistration());
    }),
    authHandlers.signedIn(),
  );
  const { person } = renderWithProviders(<SignUpPage invitation="the-token" />);

  await fillIn(person, { Benutzername: " anna ", Passwort: "correct horse battery" });

  await screen.findByText(recoveryCode);
  expect(sent).toEqual({ invitationToken: "the-token", username: "anna", password: "correct horse battery" });
});

test.each([
  ["auth.invitation-expired", "Diese Einladung ist abgelaufen. Bitte frag nach einer neuen."],
  ["auth.invitation-withdrawn", "Diese Einladung wurde zurückgezogen. Bitte frag nach einer neuen."],
  ["auth.invitation-used", "Diese Einladung wurde schon benutzt. Bitte frag nach einer neuen."],
  ["auth.invitation-unknown", "Diesen Einladungslink gibt es nicht. Prüf, ob du ihn vollständig kopiert hast."],
  ["auth.username-taken", "Diesen Benutzernamen gibt es schon. Wähl bitte einen anderen."],
])("a refused invited registration (%s) says why", async (code, message) => {
  server.use(authHandlers.refusesRegistration(code));
  const { person } = renderWithProviders(<SignUpPage invitation="the-token" />);

  await fillIn(person, invited);

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});
