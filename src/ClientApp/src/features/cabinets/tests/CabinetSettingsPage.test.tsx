import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetSettingsPage } from "../CabinetSettingsPage";
import type { Member } from "../../../apiClient/generated/data-contracts";
import { aCabinet, aMember, cabinetHandlers } from "../cabinetHandlers";
import { cabinetQueries } from "../cabinetQueries";

const office = aCabinet({ id: "c2", name: "Büro" });

const florian = aMember({ ownerId: "o1", username: "florian", isYou: true });
const anna = aMember({ ownerId: "o2", username: "anna", isYou: false });
const ben = aMember({ ownerId: "o3", username: "ben", isYou: false });

function renderSettings(bottleCount = 3, members: Member[] = [florian]) {
  server.use(cabinetHandlers.detail(office), cabinetHandlers.members("c2", members));
  return renderWithProviders(
    <CabinetSettingsPage cabinetId="c2" bottleCount={bottleCount} invitations={<p>Einladungen</p>} />,
    { path: "/cabinets/c2/settings" },
  );
}

test("the settings show the Cabinet's name ready to change, and lead back to the Cabinet", async () => {
  renderSettings();

  expect(await screen.findByRole("heading", { level: 1, name: "Barschrank „Büro“" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurück zum Barschrank" })).toHaveAttribute("href", "/cabinets/c2");
  const name = screen.getByRole("textbox", { name: "Name" });
  expect(name).toHaveValue("Büro");
  expect(name).toHaveAccessibleDescription("Höchstens 40 Zeichen.");
});

test("the Owner renames the Cabinet and is back in it", async () => {
  let sent: unknown = null;
  server.use(
    http.patch("*/api/cabinets/c2", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(aCabinet({ id: "c2", name: "Werkstatt" }));
    }),
  );
  const { person, router, queryClient } = renderSettings();

  const name = await screen.findByRole("textbox", { name: "Name" });
  await person.clear(name);
  await person.type(name, " Werkstatt  ");
  await person.click(screen.getByRole("button", { name: "Speichern" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c2");
  });
  expect(sent).toEqual({ name: "Werkstatt" });
  expect(queryClient.getQueryData(cabinetQueries.detail("c2").queryKey)).toEqual(
    aCabinet({ id: "c2", name: "Werkstatt" }),
  );
});

test("an empty or too long name is not sent", async () => {
  let renames = 0;
  server.use(
    http.patch("*/api/cabinets/c2", () => {
      renames += 1;
      return HttpResponse.json(office);
    }),
  );
  const { person } = renderSettings();
  const name = await screen.findByRole("textbox", { name: "Name" });

  await person.clear(name);
  await person.click(screen.getByRole("button", { name: "Speichern" }));
  expect(name).toHaveAccessibleDescription("Höchstens 40 Zeichen. Gib dem Barschrank einen Namen.");

  await person.type(name, "x".repeat(41));
  await person.click(screen.getByRole("button", { name: "Speichern" }));
  expect(name).toHaveAccessibleDescription("Höchstens 40 Zeichen. Der Name hat höchstens 40 Zeichen.");
  expect(renames).toBe(0);
});

test("while the name is saved the button says so", async () => {
  server.use(
    http.patch("*/api/cabinets/c2", async () => {
      await delay("infinite");
      return HttpResponse.json(office);
    }),
  );
  const { person } = renderSettings();

  await person.type(await screen.findByRole("textbox", { name: "Name" }), " am Hafen");
  await person.click(screen.getByRole("button", { name: "Speichern" }));

  expect(await screen.findByRole("button", { name: "Wird gespeichert …" })).toHaveAttribute("aria-disabled", "true");
});

test("a name the server refuses is explained", async () => {
  server.use(cabinetHandlers.refusesRename("c2", "cabinets.name-too-long"));
  const { person } = renderSettings();

  await person.click(await screen.findByRole("button", { name: "Speichern" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Der Name hat höchstens 40 Zeichen.");
});

test("a Cabinet that is gone by now is explained", async () => {
  server.use(cabinetHandlers.refusesRename("c2", "cabinets.not-found"));
  const { person } = renderSettings();

  await person.click(await screen.findByRole("button", { name: "Speichern" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Diesen Barschrank gibt es nicht mehr.");
});

test.each([
  [3, "Löscht „Büro“ mit allen 3 Flaschen."],
  [1, "Löscht „Büro“ mit seiner einen Flasche."],
  [0, "Löscht „Büro“. Er enthält keine Flaschen."],
])("deleting the Cabinet says how many Bottles go with it (%i)", async (bottleCount, contents) => {
  renderSettings(bottleCount);

  const deletion = await screen.findByRole("region", { name: "Barschrank löschen" });
  expect(deletion).toHaveTextContent(
    `${contents} Gedruckte QR-Codes führen danach ins Leere. Tippe zur Bestätigung den Namen ein.`,
  );
});

test("the Cabinet is deleted only after its exact name is typed, and the Owner is sent on with the button busy", async () => {
  let deletions = 0;
  server.use(
    http.delete("*/api/cabinets/c2", () => {
      deletions += 1;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { person, router } = renderSettings();
  const confirmation = await screen.findByRole("textbox", { name: "Name zur Bestätigung" });
  const submit = screen.getByRole("button", { name: "Endgültig löschen" });

  expect(submit).toHaveAttribute("aria-disabled", "true");
  await person.type(confirmation, "büro");
  expect(submit).toHaveAttribute("aria-disabled", "true");
  await person.click(submit);
  expect(deletions).toBe(0);

  await person.clear(confirmation);
  await person.type(confirmation, "Büro");
  expect(submit).toHaveAttribute("aria-disabled", "false");
  await person.click(submit);

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
  expect(deletions).toBe(1);
  expect(screen.getByRole("button", { name: "Wird gelöscht …" })).toHaveAttribute("aria-disabled", "true");
});

test("while the Cabinet is deleted the button says so", async () => {
  server.use(
    http.delete("*/api/cabinets/c2", async () => {
      await delay("infinite");
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { person } = renderSettings();

  await person.type(await screen.findByRole("textbox", { name: "Name zur Bestätigung" }), "Büro");
  await person.click(screen.getByRole("button", { name: "Endgültig löschen" }));

  expect(await screen.findByRole("button", { name: "Wird gelöscht …" })).toHaveAttribute("aria-disabled", "true");
});

test("a deletion the server refuses is explained", async () => {
  server.use(cabinetHandlers.refusesDeletion("c2"));
  const { person } = renderSettings();

  await person.type(await screen.findByRole("textbox", { name: "Name zur Bestätigung" }), "Büro");
  await person.click(screen.getByRole("button", { name: "Endgültig löschen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Diesen Barschrank gibt es nicht mehr.");
});

test("a Cabinet nobody shares lists the Owner as its only Member, marked as them, with no way to leave", async () => {
  renderSettings();

  const members = await screen.findByRole("region", { name: "Mitglieder" });
  expect(await within(members).findByRole("listitem")).toHaveTextContent("florian du");
  expect(within(members).getByText("Einladungen")).toBeVisible();
  expect(within(members).queryByRole("button", { name: "Barschrank verlassen" })).not.toBeInTheDocument();
  expect(within(members).queryByRole("button", { name: /entfernen/iu })).not.toBeInTheDocument();
});

test("a shared Cabinet lists every Member, and its deletion names the others", async () => {
  renderSettings(2, [anna, florian, ben]);

  const members = await screen.findByRole("region", { name: "Mitglieder" });
  await waitFor(() => {
    expect(
      within(members)
        .getAllByRole("listitem")
        .map((member) => member.textContent),
    ).toEqual(["annaEntfernen", "florian du", "benEntfernen"]);
  });
  expect(screen.getByRole("region", { name: "Barschrank löschen" })).toHaveTextContent(
    "Löscht „Büro“ mit allen 2 Flaschen, auch für anna und ben.",
  );
});

test("a Member removes another after confirming", async () => {
  let ended = 0;
  server.use(
    http.delete("*/api/cabinets/c2/members/o2", () => {
      ended += 1;
      server.use(cabinetHandlers.members("c2", [florian]));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { person, router } = renderSettings(3, [anna, florian]);

  await person.click(await screen.findByRole("button", { name: "anna entfernen" }));
  const sheet = await screen.findByRole("dialog", { name: "anna entfernen?" });
  expect(sheet).toHaveTextContent("anna sieht „Büro“ danach nicht mehr. Alle Flaschen bleiben im Barschrank.");
  await person.click(within(sheet).getByRole("button", { name: "Entfernen" }));

  await waitFor(() => {
    expect(screen.queryByText("anna")).not.toBeInTheDocument();
  });
  expect(ended).toBe(1);
  expect(router.state.location.pathname).toBe("/cabinets/c2/settings");
});

test("a Member leaves a shared Cabinet after confirming and is sent on", async () => {
  server.use(cabinetHandlers.endsMembership("c2", "o1"));
  const { person, router } = renderSettings(3, [anna, florian]);

  await person.click(await screen.findByRole("button", { name: "Barschrank verlassen" }));
  const sheet = await screen.findByRole("dialog", { name: "Barschrank verlassen?" });
  expect(sheet).toHaveTextContent("„Büro“ bleibt mit allen Flaschen bei anna.");
  await person.click(within(sheet).getByRole("button", { name: "Verlassen" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/");
  });
});

test("ending a membership the server refuses is explained", async () => {
  server.use(cabinetHandlers.refusesEndingMembership("c2", "o1", "cabinets.last-member"));
  const { person } = renderSettings(3, [anna, florian]);

  await person.click(await screen.findByRole("button", { name: "Barschrank verlassen" }));
  const sheet = await screen.findByRole("dialog", { name: "Barschrank verlassen?" });
  await person.click(within(sheet).getByRole("button", { name: "Verlassen" }));

  expect(await within(sheet).findByRole("alert")).toHaveTextContent(
    "Du bist das letzte Mitglied. Lösch den Barschrank stattdessen.",
  );
});

test("while a membership ends the confirmation says so, and the sheet can be closed instead", async () => {
  server.use(
    http.delete("*/api/cabinets/c2/members/o2", async () => {
      await delay("infinite");
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { person } = renderSettings(3, [anna, florian]);

  await person.click(await screen.findByRole("button", { name: "anna entfernen" }));
  const sheet = await screen.findByRole("dialog", { name: "anna entfernen?" });
  expect(within(sheet).getByRole("button", { name: "Abbrechen" })).toBeVisible();
  await person.click(within(sheet).getByRole("button", { name: "Entfernen" }));

  expect(await within(sheet).findByRole("button", { name: "Einen Moment …" })).toHaveAttribute("aria-disabled", "true");
});
