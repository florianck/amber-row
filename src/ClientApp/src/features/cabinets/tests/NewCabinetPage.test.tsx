import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { NewCabinetPage } from "../NewCabinetPage";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";
import { cabinetQueries } from "../cabinetQueries";

test("a new Owner is asked to name their first Cabinet", async () => {
  renderWithProviders(<NewCabinetPage occasion="first" account={<a href="/account">Konto</a>} />, {
    path: "/cabinets/new",
  });

  expect(await screen.findByRole("heading", { level: 1, name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  expect(
    screen.getByText(
      "Ein Barschrank ist ein Ort mit Flaschen, etwa „Zuhause“ oder „Büro“. Jeder bekommt seine eigene Karte.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription("Höchstens 40 Zeichen.");
  expect(screen.getByRole("link", { name: "Konto" })).toBeVisible();
});

test("the Owner names the Cabinet and lands in it, the button busy until then", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/cabinets", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(aCabinet({ id: "c1", name: "Zuhause" }), { status: 201 });
    }),
  );
  const { person, router, queryClient } = renderWithProviders(<NewCabinetPage occasion="first" account={null} />, {
    path: "/cabinets/new",
  });

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "  Zuhause ");
  await person.click(screen.getByRole("button", { name: "Barschrank anlegen" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c1");
  });
  expect(sent).toEqual({ name: "Zuhause" });
  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(
    aCabinet({ id: "c1", name: "Zuhause" }),
  );
  expect(screen.getByRole("button", { name: "Wird angelegt …" })).toHaveAttribute("aria-disabled", "true");
});

test("a Cabinet without a name or with a too long one is not sent", async () => {
  const { person } = renderWithProviders(<NewCabinetPage occasion="first" account={null} />, { path: "/cabinets/new" });
  const name = await screen.findByRole("textbox", { name: "Name" });

  await person.type(name, "   ");
  await person.click(screen.getByRole("button", { name: "Barschrank anlegen" }));
  expect(name).toHaveAccessibleDescription("Höchstens 40 Zeichen. Gib dem Barschrank einen Namen.");

  await person.clear(name);
  await person.type(name, "x".repeat(41));
  expect(name).toHaveAccessibleDescription("Höchstens 40 Zeichen. Der Name hat höchstens 40 Zeichen.");

  await person.clear(name);
  await person.type(name, ` ${"x".repeat(40)} `);
  expect(name).toHaveAccessibleDescription("Höchstens 40 Zeichen.");
});

test("while the Cabinet is created the button says so", async () => {
  server.use(
    http.post("*/api/cabinets", async () => {
      await delay("infinite");
      return HttpResponse.json(aCabinet(), { status: 201 });
    }),
  );
  const { person } = renderWithProviders(<NewCabinetPage occasion="first" account={null} />, { path: "/cabinets/new" });

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Zuhause");
  await person.click(screen.getByRole("button", { name: "Barschrank anlegen" }));

  expect(await screen.findByRole("button", { name: "Wird angelegt …" })).toHaveAttribute("aria-disabled", "true");
});

test("a name the server refuses is explained", async () => {
  server.use(cabinetHandlers.refusesCreation("cabinets.name-too-long"));
  const { person } = renderWithProviders(<NewCabinetPage occasion="first" account={null} />, { path: "/cabinets/new" });

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Zuhause");
  await person.click(screen.getByRole("button", { name: "Barschrank anlegen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Der Name hat höchstens 40 Zeichen.");
});

test("an unexpected failure asks to try again", async () => {
  server.use(http.post("*/api/cabinets", () => new HttpResponse(null, { status: 500 })));
  const { person } = renderWithProviders(<NewCabinetPage occasion="first" account={null} />, { path: "/cabinets/new" });

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Zuhause");
  await person.click(screen.getByRole("button", { name: "Barschrank anlegen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Das hat nicht geklappt. Versuch es bitte noch einmal.");
});

test("an Owner with Cabinets is asked for another one and can go back", async () => {
  renderWithProviders(<NewCabinetPage occasion="another" account={<a href="/account">Konto</a>} />, {
    path: "/cabinets/new",
  });

  expect(await screen.findByRole("heading", { level: 1, name: "Neuer Barschrank" })).toBeVisible();
  expect(screen.getByText("Zum Beispiel „Büro“ oder „Ferienhaus“.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurück zum Barschrank" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "Konto" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Lege deinen ersten Barschrank an" })).not.toBeInTheDocument();
});

test("the Owner names another Cabinet and lands in it", async () => {
  server.use(cabinetHandlers.createsAsNamed("c2"));
  const { person, router } = renderWithProviders(<NewCabinetPage occasion="another" account={null} />, {
    path: "/cabinets/new",
  });

  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Büro");
  await person.click(screen.getByRole("button", { name: "Anlegen" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c2");
  });
});

test("a first Cabinet offers no way back", async () => {
  renderWithProviders(<NewCabinetPage occasion="first" account={null} />, { path: "/cabinets/new" });

  expect(await screen.findByRole("heading", { level: 1, name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Zurück zum Barschrank" })).not.toBeInTheDocument();
});
