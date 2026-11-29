import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { SignInPage } from "../SignInPage";
import { anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";

test("an empty form names what is missing instead of calling the server", async () => {
  const { person } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.click(await screen.findByRole("button", { name: "Anmelden" }));

  expect(screen.getByRole("textbox", { name: "Benutzername" })).toHaveAccessibleDescription(
    "Gib einen Benutzernamen ein.",
  );
  expect(screen.getByLabelText("Passwort", { selector: "input" })).toHaveAccessibleDescription("Gib ein Passwort ein.");
});

test("an Owner signs in with username and password and lands on the start page", async () => {
  server.use(authHandlers.signsIn(), authHandlers.signedIn(anOwner({ username: "niko" })));
  const { person, router, queryClient } = renderWithProviders(<SignInPage />, { path: "/sign-in" });

  await person.type(await screen.findByRole("textbox", { name: "Benutzername" }), " niko ");
  await person.type(screen.getByLabelText("Passwort", { selector: "input" }), "correct horse battery");
  await person.click(screen.getByRole("button", { name: "Anmelden" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toEqual(anOwner({ username: "niko" }));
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

  expect(await screen.findByRole("link", { name: "Konto erstellen" })).toHaveAttribute("href", "/sign-up");
});
