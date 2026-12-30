import { cleanup, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { aTasting, tastingHandlers } from "../tastingHandlers";
import { button, names, save, showLineUp, three, threadGoes } from "./lineUpPage";
import { lineUp } from "./tastingPage";

test("after a move the focus stays on the same button of the same Dram and the new place is announced", async () => {
  const { person } = await showLineUp();

  await person.click(button("Arran nach unten"));

  expect(names()).toEqual(["Bowmore", "Arran", "Caol Ila"]);
  expect(button("Arran nach unten")).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("Arran, jetzt Platz 2 von 3");
});

test("at an end the focus goes to the opposite button", async () => {
  const { person } = await showLineUp();

  button("Bowmore nach unten").focus();
  await person.keyboard("{Enter}");
  expect(button("Bowmore nach unten")).toBeDisabled();
  expect(button("Bowmore nach oben")).toHaveFocus();

  await person.keyboard("{Enter}{Enter}");
  expect(names()).toEqual(["Bowmore", "Arran", "Caol Ila"]);
  expect(button("Bowmore nach oben")).toBeDisabled();
  expect(button("Bowmore nach unten")).toHaveFocus();
});

test("after removing, the focus goes to the next card and the removal is announced", async () => {
  const { person } = await showLineUp();

  await person.click(button("Bowmore entfernen"));

  expect(names()).toEqual(["Arran", "Caol Ila"]);
  expect(lineUp()[1]).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("Bowmore entfernt");
});

test("after removing the last card, the focus goes to the one before", async () => {
  const { person } = await showLineUp();

  await person.click(button("Caol Ila entfernen"));

  expect(lineUp()[1]).toHaveFocus();
});

test("two Drams cannot lose one, and the reason is written", async () => {
  await showLineUp(aTasting());

  const remove = button("Lagavulin 16 entfernen");
  expect(remove).toBeDisabled();
  expect(remove).toHaveAccessibleDescription("Ein Tasting braucht mindestens zwei Flaschen.");
});

test("nothing is sent before saving, and saving sends the whole Line-up once", async () => {
  const received: unknown[] = [];
  const { person, router } = await showLineUp();
  server.use(tastingHandlers.setsLineUp(three(), received));

  await person.click(button("Caol Ila nach oben"));
  await person.click(button("Caol Ila nach oben"));
  await person.click(button("Arran entfernen"));
  expect(received).toEqual([]);

  await person.dblClick(save());

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/tastings/t1");
  });
  expect(received).toEqual([{ drams: [{ dramId: "d3" }, { dramId: "d2" }] }]);
  expect(router.history.length).toBe(1);
});

test("an unchanged Line-up cannot be saved and keeps its thread", async () => {
  const received: unknown[] = [];
  const { person } = await showLineUp();
  server.use(tastingHandlers.setsLineUp(three(), received));
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(threadGoes()).not.toBeInTheDocument();

  await person.click(button("Arran nach unten"));
  expect(save()).not.toHaveAttribute("aria-disabled", "true");
  expect(threadGoes()).toBeVisible();

  await person.click(button("Arran nach oben"));
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(threadGoes()).not.toBeInTheDocument();
  await person.click(save());
  expect(received).toEqual([]);
});

test("without a thread nothing is said about it", async () => {
  const { person } = await showLineUp(three({ thread: null }));

  await person.click(button("Arran nach unten"));

  expect(threadGoes()).not.toBeInTheDocument();
});

test("offline, the Line-up can be changed but not saved", async () => {
  const { person } = await showLineUp();
  goOffline();

  await person.click(button("Arran nach unten"));

  expect(names()).toEqual(["Bowmore", "Arran", "Caol Ila"]);
  expect(offlineStateOf(save())).toEqual(needingConnection);
});

test.each([
  ["tastings.dram-gone", "Jemand hat das Tasting gerade geändert. Hier ist der neue Stand.", "/tastings/t1/line-up"],
  ["tastings.already-completed", "Dieses Tasting ist schon abgeschlossen.", "/tastings/t1"],
])("after %s the new state is shown with a message and the draft is dropped", async (code, message, path) => {
  const { person, router } = await showLineUp();
  const changed = three({ drams: three().drams.slice(0, 2) });
  server.use(tastingHandlers.detail(changed), tastingHandlers.refusesLineUp("t1", code));

  await person.click(button("Arran nach unten"));
  await person.click(save());

  expect(await screen.findByText(message)).toBeVisible();
  expect(names()).toEqual(["Arran", "Bowmore"]);
  expect(save()).toHaveAttribute("aria-disabled", "true");
  expect(router.state.location.pathname).toBe(path);
});

test("another failure keeps the draft and is shown", async () => {
  const { person } = await showLineUp();
  server.use(tastingHandlers.refusesLineUp("t1", "tastings.line-up-entry-invalid", 400));

  await person.click(button("Arran nach unten"));
  await person.click(save());

  expect(await screen.findByText(/konnte so nicht gespeichert werden/u)).toBeVisible();
  expect(names()).toEqual(["Bowmore", "Arran", "Caol Ila"]);
});

test("leaving discards the draft", async () => {
  const first = await showLineUp();
  await first.person.click(button("Arran nach unten"));
  cleanup();

  await showLineUp();

  expect(names()).toEqual(["Arran", "Bowmore", "Caol Ila"]);
});

test("the back link says that it leads to the Tasting", async () => {
  await showLineUp();

  expect(screen.getByRole("link", { name: "Zurück zum Tasting" })).toHaveAttribute("href", "/tastings/t1");
});
