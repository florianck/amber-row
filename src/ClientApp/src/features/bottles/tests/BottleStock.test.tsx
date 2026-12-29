import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { goOffline, needsConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { renderBottlePage } from "./bottlePage";
import { deferred } from "./fakePhotos";
import { renderEdit, save } from "./editBottlePage";

const stock = () => screen.getByRole("textbox", { name: "Bestand" });

test("the Stock sits under Nur für dich, counts the open bottle and is saved with the details", async () => {
  const { person, received } = renderEdit({ stock: 4 });

  const privateSection = await screen.findByRole("group", { name: "Nur für dich" });
  expect(within(privateSection).getByRole("textbox", { name: "Bestand" })).toHaveValue("4");
  expect(stock()).toHaveAccessibleDescription(
    "Wie viele Flaschen davon du hast, die geöffnete mitgezählt. Gäste sehen das nie.",
  );
  await person.clear(stock());
  await person.type(stock(), "3");
  await person.click(save());

  await waitFor(() => {
    expect(received).toHaveLength(1);
  });
  expect(received[0]).toMatchObject({ details: { stock: 3 } });
});

test("a Stock outside 1 to 99 is refused at the field", async () => {
  const { person, received } = renderEdit();

  await person.clear(await screen.findByRole("textbox", { name: "Bestand" }));
  await person.type(stock(), "0");
  await person.click(save());

  expect(await screen.findByText("Ganze Flaschen von 1 bis 99.")).toBeVisible();
  expect(received).toEqual([]);
});

test("with a next bottle left, Nächste öffnen replaces Ausgetrunken and opens it at once", async () => {
  const { person, received } = renderEdit({ stock: 4 });
  server.use(bottleHandlers.edits(aBottle({ id: "b1", cabinetId: "c1", stock: 3 }), received));

  const menu = await screen.findByRole("group", { name: "Auf der Karte" });
  expect(within(menu).queryByRole("switch", { name: "Ausgetrunken" })).toBeNull();
  const openNext = within(menu).getByRole("button", { name: "Nächste öffnen" });
  expect(openNext).toHaveAccessibleDescription("Noch 4 Flaschen, die geöffnete mitgezählt. Sie bleibt auf der Karte.");
  await person.click(openNext);

  expect(await screen.findByText("Nächste Flasche geöffnet")).toBeVisible();
  expect(received).toEqual([{ openNext: true }]);
  expect(stock()).toHaveValue("3");
});

test("when no next bottle is left, Nächste öffnen says so and the Stock stays", async () => {
  const { person } = renderEdit({ stock: 4 });
  server.use(bottleHandlers.refusesEditing("b1", "bottles.no-next-bottle"));

  await person.click(await screen.findByRole("button", { name: "Nächste öffnen" }));

  expect(await screen.findByText("Es ist keine Flasche mehr da, die du öffnen kannst.")).toBeVisible();
  expect(stock()).toHaveValue("4");
});

test("while the next bottle is being opened, Nächste öffnen cannot be pressed again", async () => {
  const { person, received } = renderEdit({ stock: 4 });
  const answered = deferred();
  server.use(
    http.patch("*/api/bottles/b1", async ({ request }) => {
      received.push(await request.json());
      await answered.promise;
      return HttpResponse.json(aBottle({ id: "b1", cabinetId: "c1", stock: 3 }));
    }),
  );

  const openNext = await screen.findByRole("button", { name: "Nächste öffnen" });
  await person.click(openNext);
  await waitFor(() => {
    expect(openNext).toHaveAttribute("aria-disabled", "true");
  });
  await person.click(openNext);
  answered.resolve();

  expect(await screen.findByText("Nächste Flasche geöffnet")).toBeVisible();
  expect(received).toEqual([{ openNext: true }]);
});

test("offline, Nächste öffnen needs the connection and still explains the remaining bottles", async () => {
  const { person, received } = renderEdit({ stock: 4 });
  const openNext = await screen.findByRole("button", { name: "Nächste öffnen" });

  goOffline();
  await person.click(openNext);

  expect(offlineStateOf(openNext)).toEqual({
    disabled: "true",
    hints: ["Noch 4 Flaschen, die geöffnete mitgezählt. Sie bleibt auf der Karte.", needsConnection],
  });
  expect(received).toEqual([]);
});

test("with the last bottle open, Ausgetrunken works as before", async () => {
  renderEdit({ stock: 1 });

  const menu = await screen.findByRole("group", { name: "Auf der Karte" });
  expect(within(menu).getByRole("switch", { name: "Ausgetrunken" })).toBeVisible();
  expect(within(menu).queryByRole("button", { name: "Nächste öffnen" })).toBeNull();
});

test("the Owner sees the Stock on the Bottle's page under Nur für dich", async () => {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1", stock: 4 })));
  renderBottlePage();

  expect(await screen.findByRole("region", { name: "Nur für dich" })).toHaveTextContent("Bestand: 4 Flaschen");
});
