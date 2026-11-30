import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { watchSavedFiles } from "../../../testing/savedFiles";
import { server } from "../../../testing/server";
import { MenuSharing } from "../MenuSharing";
import { menuHandlers } from "../menuHandlers";

test("offline, the Karte tab prints neither the whole Printed Menu nor the Cover Page", async () => {
  const { saved } = watchSavedFiles();
  server.use(
    menuHandlers.menu("c1"),
    menuHandlers.link("c1"),
    menuHandlers.printedMenu("c1", "Gedruckte Karte Zuhause.pdf"),
  );
  const { person } = renderWithProviders(<MenuSharing cabinetId="c1" />, { path: "/cabinets/c1/menu" });
  await screen.findByRole("button", { name: /Gedruckte Karte/u });
  goOffline();

  await person.click(screen.getByRole("button", { name: /Gedruckte Karte/u }));

  expect(offlineStateOf(screen.getByRole("button", { name: /Gedruckte Karte/u }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: /Nur Titelseite/u }))).toEqual(needingConnection);
  expect(saved).toEqual([]);
});
