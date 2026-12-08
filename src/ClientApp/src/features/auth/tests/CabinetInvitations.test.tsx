import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { AccountPage } from "../AccountPage";
import { CabinetInvitations } from "../CabinetInvitations";
import { aCreatedInvitation, anInvitation, anOwner, authHandlers } from "../authHandlers";

const intoOffice = { cabinetId: "c2", cabinetName: "Büro" };

test("only the Owner's open Invitations into this Cabinet are listed, each ready to withdraw", async () => {
  server.use(
    authHandlers.invitations([
      anInvitation({ id: "a", ...intoOffice, expiresAt: "2026-12-06T23:30:00Z" }),
      anInvitation({ id: "b", ...intoOffice, status: "accepted", accepter: "ben" }),
      anInvitation({ id: "c", cabinetId: "c9", cabinetName: "Zuhause" }),
      anInvitation({ id: "d" }),
    ]),
  );
  renderWithProviders(<CabinetInvitations cabinetId="c2" />);

  const invitations = await screen.findByRole("region", { name: "Einladungslinks" });
  expect(invitations).toHaveTextContent(
    "Mit einem Einladungslink tritt ein Freund diesem Barschrank bei. Jeder Link gilt 7 Tage, einmal, und zählt zu deinen 3 offenen Einladungen.",
  );
  const open = await within(invitations).findByRole("listitem");
  expect(open).toHaveTextContent("Offene Einladung");
  expect(open).toHaveTextContent("Gültig bis 7. Dezember 2026");
  expect(within(invitations).getAllByRole("listitem")).toHaveLength(1);
  expect(within(open).getByRole("button", { name: "Zurückziehen" })).toBeVisible();
});

test("a new Cabinet Invitation shows its join link once, ready to copy, and joins the list", async () => {
  const token = "q8Zt3XwR7mN2vB5kL9pQ1g";
  let cabinetId: string | null = null;
  server.use(
    authHandlers.invitations([]),
    http.post("*/api/auth/invitations", ({ request }) => {
      cabinetId = new URL(request.url).searchParams.get("cabinetId");
      server.use(authHandlers.invitations([anInvitation(intoOffice)]));
      return HttpResponse.json(aCreatedInvitation({ token }), { status: 201 });
    }),
  );
  const { person } = renderWithProviders(<CabinetInvitations cabinetId="c2" />);

  await person.click(await screen.findByRole("button", { name: "Einladungslink erstellen" }));

  const link = `${globalThis.location.origin}/join?invitation=${token}`;
  expect(await screen.findByText(link)).toBeVisible();
  expect(cabinetId).toBe("c2");
  await person.click(screen.getByRole("button", { name: "Link kopieren" }));
  await expect(navigator.clipboard.readText()).resolves.toBe(link);
  expect(await screen.findByText("Offene Einladung")).toBeVisible();
});

test("withdrawing a Cabinet Invitation removes it from the list", async () => {
  server.use(
    authHandlers.invitations([anInvitation(intoOffice)]),
    http.delete("*/api/auth/invitations/:id", () => {
      server.use(authHandlers.invitations([]));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { person } = renderWithProviders(<CabinetInvitations cabinetId="c2" />);

  await person.click(await screen.findByRole("button", { name: "Zurückziehen" }));

  await waitFor(() => {
    expect(screen.queryByText("Offene Einladung")).toBeNull();
  });
});

test("a refused Cabinet Invitation says why", async () => {
  server.use(authHandlers.invitations([]), authHandlers.refusesInvitation("auth.invitation-limit-reached"));
  const { person } = renderWithProviders(<CabinetInvitations cabinetId="c2" />);

  await person.click(await screen.findByRole("button", { name: "Einladungslink erstellen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Du hast schon 3 offene Einladungen. Zieh eine zurück, um eine neue zu erstellen.",
  );
});

test("offline, no Cabinet Invitation can be created or withdrawn", async () => {
  server.use(authHandlers.invitations([anInvitation(intoOffice)]));
  renderWithProviders(<CabinetInvitations cabinetId="c2" />);
  await screen.findByRole("button", { name: "Zurückziehen" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Einladungslink erstellen" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Zurückziehen" }))).toEqual(needingConnection);
});

test("on the account page, a Cabinet Invitation names its Cabinet", async () => {
  server.use(
    authHandlers.receivedInvitations(),
    authHandlers.invitations([
      anInvitation({ id: "a", status: "accepted", accepter: "anna", cabinetId: "c2", cabinetName: "Büro" }),
      anInvitation({ id: "b", cabinetId: "c2", cabinetName: "Büro" }),
    ]),
  );
  renderWithProviders(<AccountPage owner={anOwner()} />);

  const [accepted, open] = await screen.findAllByRole("listitem");
  expect(accepted).toHaveTextContent("annahat die Einladung in „Büro“ angenommen");
  expect(open).toHaveTextContent("Einladung in „Büro“");
});

test("without open Cabinet Invitations there is no list", async () => {
  server.use(authHandlers.invitations([anInvitation({ ...intoOffice, status: "accepted", accepter: "ben" })]));
  renderWithProviders(<CabinetInvitations cabinetId="c2" />);

  await screen.findByRole("button", { name: "Einladungslink erstellen" });
  await waitFor(() => {
    expect(screen.queryByRole("list")).toBeNull();
  });
});

test("while a Cabinet Invitation is created, the button says so", async () => {
  server.use(
    authHandlers.invitations([]),
    http.post("*/api/auth/invitations", () => delay("infinite")),
  );
  const { person } = renderWithProviders(<CabinetInvitations cabinetId="c2" />);

  await person.click(await screen.findByRole("button", { name: "Einladungslink erstellen" }));

  expect(await screen.findByRole("button", { name: "Einladung wird erstellt …" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

test("while one Cabinet Invitation is withdrawn, only its button says so", async () => {
  server.use(
    authHandlers.invitations([anInvitation({ id: "a", ...intoOffice }), anInvitation({ id: "b", ...intoOffice })]),
    http.delete("*/api/auth/invitations/:id", () => delay("infinite")),
  );
  const { person } = renderWithProviders(<CabinetInvitations cabinetId="c2" />);
  await waitFor(() => {
    expect(screen.getAllByRole("button", { name: "Zurückziehen" })).toHaveLength(2);
  });

  const [first = document.body, second] = screen.getAllByRole("button", { name: "Zurückziehen" });
  await person.click(first);

  expect(await screen.findByRole("button", { name: "Wird zurückgezogen …" })).toBeVisible();
  expect(second).toHaveAccessibleName("Zurückziehen");
});
