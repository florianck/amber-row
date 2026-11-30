import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetSettingsPage } from "../CabinetSettingsPage";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";
import { cabinetQueries } from "../cabinetQueries";

const office = aCabinet({ id: "c2", name: "Büro" });

function renderSettings() {
  server.use(cabinetHandlers.detail(office));
  return renderWithProviders(<CabinetSettingsPage cabinetId="c2" />, { path: "/cabinets/c2/settings" });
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
