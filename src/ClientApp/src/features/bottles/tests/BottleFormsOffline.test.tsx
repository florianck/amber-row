import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, needingConnection, needsConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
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

function photo(key: string, main: boolean) {
  return { key, url: `http://localhost:9000/photos/${key}`, main };
}

test("offline, no photo of an edited Bottle can be starred, removed or added", async () => {
  const starred: unknown[] = [];
  const removed: string[] = [];
  server.use(
    bottleHandlers.marksMainPhoto(aBottle({ id: "b1" }), starred),
    bottleHandlers.removesPhoto(aBottle({ id: "b1" }), removed),
  );
  const { person } = renderEdit({ photos: [photo("k1", true), photo("k2", false)] });
  await screen.findByRole("button", { name: "Foto 2 als Hauptfoto" });

  goOffline();
  const star = screen.getByRole("button", { name: "Foto 2 als Hauptfoto" });
  await person.click(star);
  await person.click(screen.getByRole("button", { name: "Foto 1 entfernen" }));

  for (const action of [
    star,
    screen.getByRole("button", { name: "Foto 1 entfernen" }),
    screen.getByRole("button", { name: "Foto hinzufügen" }),
  ]) {
    expect(offlineStateOf(action)).toEqual(needingConnection);
  }
  expect(star).toHaveAttribute("aria-pressed", "false");
  expect([starred, removed]).toEqual([[], []]);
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
