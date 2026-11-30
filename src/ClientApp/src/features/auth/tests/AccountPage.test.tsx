import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { AccountPage } from "../AccountPage";
import { aCreatedInvitation, anInvitation, anOwner, authHandlers } from "../authHandlers";

const niko = anOwner({ username: "niko" });

test("the account shows who is signed in and explains Invitations when there are none yet", async () => {
  server.use(authHandlers.invitations([]));
  renderWithProviders(<AccountPage owner={niko} />);

  expect(await screen.findByRole("heading", { level: 1, name: "Konto" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurück" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("heading", { name: "niko" })).toBeVisible();
  expect(screen.getByText("N")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Einladungen" })).toBeVisible();
  expect(screen.getByText("Noch keine Einladungen.")).toBeVisible();
  expect(
    screen.getByText(
      "Mit einer Einladung legt sich ein Freund ein eigenes Konto an. Du kannst bis zu 3 offene Einladungen haben, jede gilt 7 Tage.",
    ),
  ).toBeVisible();
});

test("each Invitation shows whether it is still open or who accepted it", async () => {
  server.use(
    authHandlers.invitations([
      anInvitation({ id: "a", status: "accepted", accepter: "anna" }),
      anInvitation({ id: "b", status: "open", expiresAt: "2026-12-06T23:30:00Z" }),
    ]),
  );
  renderWithProviders(<AccountPage owner={niko} />);

  const [accepted, open] = await screen.findAllByRole("listitem");
  expect(accepted).toHaveTextContent("anna");
  expect(accepted).toHaveTextContent("hat die Einladung angenommen");

  expect(open).toHaveTextContent("Offene Einladung");
  expect(open).toHaveTextContent("Gültig bis 7. Dezember 2026");
  expect(screen.getByRole("button", { name: "Zurückziehen" })).toBeVisible();
  expect(open).toContainElement(screen.getByRole("button", { name: "Zurückziehen" }));
  expect(screen.getAllByRole("button", { name: "Zurückziehen" })).toHaveLength(1);
});

test("an Invitation whose accepter deleted their account says so", async () => {
  server.use(authHandlers.invitations([anInvitation({ status: "accepted", accepter: null })]));
  renderWithProviders(<AccountPage owner={niko} />);

  expect(await screen.findByRole("listitem")).toHaveTextContent("Gelöschtes Konto");
});

test("a new Invitation shows its link once, ready to copy, and joins the list", async () => {
  const token = "q8Zt3XwR7mN2vB5kL9pQ1g";
  server.use(authHandlers.invitations([]), authHandlers.createsInvitation(aCreatedInvitation({ token })));
  const { person } = renderWithProviders(<AccountPage owner={niko} />);
  await screen.findByText("Noch keine Einladungen.");
  server.use(authHandlers.invitations([anInvitation()]));

  await person.click(screen.getByRole("button", { name: "Einladung erstellen" }));

  const link = `${globalThis.location.origin}/sign-up?invitation=${token}`;
  expect(await screen.findByRole("heading", { name: "Dein Einladungslink" })).toBeVisible();
  expect(screen.getByText(link)).toBeVisible();
  expect(
    screen.getByText(
      "Schick den Link jetzt an deinen Freund. Amber Row speichert ihn nicht und zeigt ihn dir nie wieder.",
    ),
  ).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Link kopieren" }));
  expect(await screen.findByRole("button", { name: "Kopiert" })).toBeVisible();
  await expect(navigator.clipboard.readText()).resolves.toBe(link);
  expect(await screen.findByText("Offene Einladung")).toBeVisible();
});

test("while an Invitation is created, the button says so", async () => {
  server.use(
    authHandlers.invitations([]),
    http.post("*/api/auth/invitations", () => delay("infinite")),
  );
  const { person } = renderWithProviders(<AccountPage owner={niko} />);

  await person.click(await screen.findByRole("button", { name: "Einladung erstellen" }));

  expect(await screen.findByRole("button", { name: "Einladung wird erstellt …" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

test.each([
  ["auth.invitation-limit-reached", "Du hast schon 3 offene Einladungen. Zieh eine zurück, um eine neue zu erstellen."],
  ["auth.something-new", "Das hat nicht geklappt. Versuch es bitte noch einmal."],
])("a refused Invitation (%s) says why", async (code, message) => {
  server.use(authHandlers.invitations([anInvitation()]), authHandlers.refusesInvitation(code));
  const { person } = renderWithProviders(<AccountPage owner={niko} />);

  await person.click(await screen.findByRole("button", { name: "Einladung erstellen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

test("withdrawing an open Invitation removes it from the list", async () => {
  let withdrawn = "";
  server.use(
    authHandlers.invitations([anInvitation({ id: "b" })]),
    http.delete("*/api/auth/invitations/:id", ({ params }) => {
      withdrawn = String(params.id);
      server.use(authHandlers.invitations([]));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { person } = renderWithProviders(<AccountPage owner={niko} />);

  await person.click(await screen.findByRole("button", { name: "Zurückziehen" }));

  expect(await screen.findByText("Noch keine Einladungen.")).toBeVisible();
  expect(withdrawn).toBe("b");
});

test("a refused withdrawal says why", async () => {
  server.use(authHandlers.invitations([anInvitation()]), authHandlers.refusesWithdrawal());
  const { person } = renderWithProviders(<AccountPage owner={niko} />);

  await person.click(await screen.findByRole("button", { name: "Zurückziehen" }));

  await waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent("Diese Einladung ist nicht mehr offen.");
  });
});

test("while one Invitation is withdrawn, only its button says so", async () => {
  server.use(
    authHandlers.invitations([anInvitation({ id: "a" }), anInvitation({ id: "b" })]),
    http.delete("*/api/auth/invitations/:id", () => delay("infinite")),
  );
  const { person } = renderWithProviders(<AccountPage owner={niko} />);
  const [first = document.body] = await screen.findAllByRole("button", { name: "Zurückziehen" });
  expect(screen.queryByRole("button", { name: "Wird zurückgezogen …" })).toBeNull();

  await person.click(first);

  expect(await screen.findByRole("button", { name: "Wird zurückgezogen …" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "Zurückziehen" })).toHaveAttribute("aria-disabled", "false");
});
