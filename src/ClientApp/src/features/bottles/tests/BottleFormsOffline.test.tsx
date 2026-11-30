import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, needingConnection, needsConnection, offlineStateOf } from "../../../testing/connection";
import { renderEdit } from "./editBottlePage";
import { renderPage } from "./newBottlePage";

test("offline, an edited Bottle can be neither saved, given a new photo nor deleted", async () => {
  const { person } = renderEdit();
  await screen.findByRole("button", { name: "Flasche löschen" });

  goOffline();
  const remove = screen.getByRole("button", { name: "Flasche löschen" });
  await person.click(remove);

  expect(offlineStateOf(screen.getByRole("button", { name: "Speichern" }))).toEqual(needingConnection);
  expect(offlineStateOf(screen.getByRole("button", { name: "Foto hinzufügen" }))).toEqual(needingConnection);
  expect(offlineStateOf(remove)).toEqual(needingConnection);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("offline, a new Bottle can be neither saved nor given a photo", async () => {
  renderPage();
  await screen.findByRole("button", { name: "Speichern" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Speichern" }))).toEqual({
    disabled: "true",
    hints: ["Bitte wähle eine Spirituosenart.", needsConnection],
  });
  expect(offlineStateOf(screen.getByRole("button", { name: "Foto hinzufügen" }))).toEqual(needingConnection);
});
