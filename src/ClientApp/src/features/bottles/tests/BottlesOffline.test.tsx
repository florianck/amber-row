import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { AddBottleButton } from "../AddBottleButton";
import { BottlePage } from "../BottlePage";
import { CabinetBottles } from "../CabinetBottles";
import { aBottle, bottleHandlers } from "../bottleHandlers";

test("offline, ＋ does not offer to add a Bottle", async () => {
  const { person } = renderWithProviders(<AddBottleButton cabinetId="c1" />);
  await screen.findByRole("button", { name: "Flasche hinzufügen" });
  goOffline();

  await person.click(screen.getByRole("button", { name: "Flasche hinzufügen" }));

  expect(offlineStateOf(screen.getByRole("button", { name: "Flasche hinzufügen" }))).toEqual(needingConnection);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("offline, an empty Cabinet does not offer to add its first Bottle", async () => {
  server.use(bottleHandlers.list("c1", []));
  renderWithProviders(<CabinetBottles cabinetId="c1" />);
  await screen.findByRole("button", { name: "Erste Flasche hinzufügen" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Erste Flasche hinzufügen" }))).toEqual(needingConnection);
});

test("offline, the Bottle's page shows the Bottle but does not lead to editing it", async () => {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1" })));
  renderWithProviders(<BottlePage bottleId="b1" />, { path: "/bottles/b1" });
  await screen.findByRole("heading", { level: 1, name: "Metaxa 12 Stars" });

  goOffline();

  expect(screen.queryByRole("link", { name: "Bearbeiten" })).not.toBeInTheDocument();
  expect(offlineStateOf(screen.getByRole("button", { name: "Bearbeiten" }))).toEqual(needingConnection);
});

test("offline, the Bottle's page does not print its Menu Page", async () => {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1" })));
  renderWithProviders(<BottlePage bottleId="b1" />, { path: "/bottles/b1" });
  await screen.findByRole("heading", { level: 1, name: "Metaxa 12 Stars" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Kartenseite" }))).toEqual(needingConnection);
});
