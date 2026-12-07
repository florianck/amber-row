import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetSettingsPage } from "../CabinetSettingsPage";
import { CabinetShell } from "../CabinetShell";
import { NewCabinetPage } from "../NewCabinetPage";
import { aCabinet, aMember, cabinetHandlers } from "../cabinetHandlers";

const home = aCabinet({ id: "c1", name: "Zuhause" });

test("offline, a Cabinet can be neither renamed nor deleted", async () => {
  server.use(cabinetHandlers.detail(home), cabinetHandlers.members("c1"));
  renderWithProviders(<CabinetSettingsPage cabinetId="c1" bottleCount={2} />, { path: "/cabinets/c1/settings" });
  await screen.findByRole("button", { name: "Speichern" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Speichern" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Endgültig löschen" }))).toEqual(needingConnection);
});

test("offline, no Member can leave or be removed", async () => {
  server.use(
    cabinetHandlers.detail(home),
    cabinetHandlers.members("c1", [
      aMember({ ownerId: "o1" }),
      aMember({ ownerId: "o2", username: "anna", isYou: false }),
    ]),
  );
  renderWithProviders(<CabinetSettingsPage cabinetId="c1" bottleCount={2} />, { path: "/cabinets/c1/settings" });
  await screen.findByRole("button", { name: "Barschrank verlassen" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Barschrank verlassen" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "anna entfernen" }))).toEqual(needingConnection);
});

test("offline, no new Cabinet can be created", async () => {
  goOffline();

  renderWithProviders(<NewCabinetPage occasion="another" account={null} />);

  expect(offlineStateOf(await screen.findByRole("button", { name: "Anlegen" }))).toEqual(needingConnection);
});

test("offline, the switcher still switches Cabinets but does not lead to a new one", async () => {
  server.use(cabinetHandlers.detail(home), cabinetHandlers.list([home, aCabinet({ id: "c2", name: "Büro" })]));
  const { person } = renderWithProviders(
    <CabinetShell cabinetId="c1" account={null} addBottle={null}>
      <p>Inhalt</p>
    </CabinetShell>,
    { path: "/cabinets/c1" },
  );
  await person.click(await screen.findByRole("button", { name: "Zuhause" }));
  await screen.findByRole("link", { name: "Büro" });

  goOffline();

  expect(screen.getByRole("link", { name: "Büro" })).toHaveAttribute("href", "/cabinets/c2");
  expect(screen.queryByRole("link", { name: "Neuer Barschrank" })).not.toBeInTheDocument();
  expect(offlineStateOf(screen.getByRole("button", { name: "Neuer Barschrank" }))).toEqual(needingConnection);
});
