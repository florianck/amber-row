import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, goOnline, needingConnection, needsConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { AccountPage } from "../AccountPage";
import { anInvitation, anOwner, authHandlers } from "../authHandlers";

async function theAccountPageGoingOffline() {
  server.use(authHandlers.receivedInvitations(), authHandlers.invitations([anInvitation({ status: "open" })]));
  renderWithProviders(<AccountPage owner={anOwner({ username: "niko" })} />);
  await screen.findByRole("heading", { level: 1, name: "Konto" });
  goOffline();
}

test("offline, nothing on the account page that writes can be used", async () => {
  await theAccountPageGoingOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Abmelden" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Einladung erstellen" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Zurückziehen" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Endgültig löschen" }))).toEqual(needingConnection);
});

test("back online, the account page can be used again", async () => {
  await theAccountPageGoingOffline();

  goOnline();

  expect(screen.getByRole("button", { name: "Abmelden" })).toBeEnabled();
  expect(screen.queryByText(needsConnection)).not.toBeInTheDocument();
});
