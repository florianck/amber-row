import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { SignInPage } from "../SignInPage";
import { anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";

test("the page says where the visitor is and leads back to the start page", async () => {
  renderWithProviders(<SignInPage />, { path: "/sign-in" });

  expect(await screen.findByRole("heading", { level: 1, name: "Anmelden" })).toBeVisible();
  expect(screen.getByText("Schön, dass du da bist.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurück" })).toHaveAttribute("href", "/");
});

test("an empty form names what is missing instead of calling the server", async () => {
  const { person } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.type(await screen.findByRole("textbox", { name: "Benutzername" }), "   ");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  expect(screen.getByRole("textbox", { name: "Benutzername" })).toHaveAccessibleDescription(
    "Gib einen Benutzernamen ein.",
  );
  expect(screen.getByLabelText("Passwort", { selector: "input" })).toHaveAccessibleDescription("Gib ein Passwort ein.");
});

test("an Owner signs in with username and password and lands on the start page", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/auth/sign-in", async ({ request }) => {
      sent = await request.json();
      return new HttpResponse(null, { status: 204 });
    }),
    authHandlers.signedIn(anOwner({ username: "niko" })),
  );
  const { person, router, queryClient } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.type(await screen.findByRole("textbox", { name: "Benutzername" }), " niko ");
  await person.type(screen.getByLabelText("Passwort", { selector: "input" }), "correct horse battery");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toEqual(anOwner({ username: "niko" }));
  expect(sent).toEqual({ username: "niko", password: "correct horse battery" });
});

test("while signing in, the button says so and cannot be pressed again", async () => {
  server.use(http.post("*/api/auth/sign-in", () => delay("infinite")));
  const { person } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.type(await screen.findByRole("textbox", { name: "Benutzername" }), "niko");
  await person.type(screen.getByLabelText("Passwort", { selector: "input" }), "correct horse battery");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  expect(await screen.findByRole("button", { name: "Wird angemeldet …" })).toHaveAttribute("aria-disabled", "true");
});

test("once signed in, the button stays busy until the next screen takes over", async () => {
  server.use(
    http.post("*/api/auth/sign-in", () => new HttpResponse(null, { status: 204 })),
    authHandlers.signedIn(anOwner({ username: "niko" })),
  );
  const { person, router } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.type(await screen.findByRole("textbox", { name: "Benutzername" }), "niko");
  await person.type(screen.getByLabelText("Passwort", { selector: "input" }), "correct horse battery");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
  expect(screen.getByRole("button", { name: "Wird angemeldet …" })).toHaveAttribute("aria-disabled", "true");
});

test("wrong credentials are refused without saying which one was wrong", async () => {
  server.use(authHandlers.refusesSignIn());
  const { person, router } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.type(await screen.findByRole("textbox", { name: "Benutzername" }), "niko");
  await person.type(screen.getByLabelText("Passwort", { selector: "input" }), "a wrong password");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Benutzername oder Passwort stimmt nicht.");
  expect(router.state.location.pathname).toBe("/sign-in");
});

test("a visitor without an account is pointed to creating one", async () => {
  renderWithProviders(<SignInPage />, { path: "/sign-in" });

  expect(await screen.findByText("Noch kein Konto?")).toBeVisible();
  expect(screen.getByRole("link", { name: "Konto erstellen" })).toHaveAttribute("href", "/sign-up");
});

test("an Owner who forgot their password is led to resetting it", async () => {
  renderWithProviders(<SignInPage />);

  expect(await screen.findByText("Passwort vergessen?")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurücksetzen" })).toHaveAttribute("href", "/password-reset");
});

test("an Owner signing in from a Cabinet Invitation returns to it, and may create an account with it instead", async () => {
  server.use(authHandlers.signsIn(), authHandlers.signedIn(anOwner({ username: "ben" })));
  const { person, router } = renderWithProviders(<SignInPage invitation="the-token" />, {
    path: "/sign-in?invitation=the-token",
  });

  expect(await screen.findByRole("link", { name: "Konto erstellen" })).toHaveAttribute(
    "href",
    "/sign-up?invitation=the-token",
  );
  await person.type(screen.getByRole("textbox", { name: "Benutzername" }), "ben");
  await person.type(screen.getByLabelText("Passwort", { selector: "input" }), "correct horse battery");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  await waitFor(() => {
    expect(router.state.location.href).toBe("/join?invitation=the-token");
  });
});
