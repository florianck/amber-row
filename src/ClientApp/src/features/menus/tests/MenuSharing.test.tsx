import { screen } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { watchSavedFiles } from "../../../testing/savedFiles";
import { server } from "../../../testing/server";
import { MenuSharing } from "../MenuSharing";
import { aMenu, aMenuBottle, aMenuLink, menuHandlers } from "../menuHandlers";
import { answeredAWhileAgo, watchRequests } from "../../../testing/taps";

const address = "https://amber-row.vercel.app/menu/c1";

function renderSharing() {
  server.use(
    menuHandlers.menu("c1", aMenu({ cabinetName: "Zuhause" })),
    menuHandlers.link("c1", aMenuLink("c1", { address, qrCode: { size: 29, path: "M4,4h7v1h-7z" } })),
  );
  return renderWithProviders(<MenuSharing cabinetId="c1" />, {
    path: "/cabinets/c1/menu",
  });
}

test("the Karte tab shows the QR code of the Menu link with the link itself", async () => {
  renderSharing();

  expect(await screen.findByText("So sehen deine Gäste Zuhause.")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Zuhause" })).toBeVisible();
  const qrCode = screen.getByRole("img", { name: "QR-Code der Karte von Zuhause" });
  expect(qrCode).toHaveAttribute("viewBox", "0 0 29 29");
  expect(qrCode.querySelector("path")).toHaveAttribute("d", "M4,4h7v1h-7z");
  expect(screen.getByText(address)).toBeVisible();
});

test("the Owner opens the Menu as a Guest sees it", async () => {
  renderSharing();

  expect(
    await screen.findByRole("link", { name: /Als Gast ansehen\s?Genau das, was der QR-Code zeigt/u }),
  ).toHaveAttribute("href", "/menu/c1?preview=true");
});

test("the Owner copies the Menu link to send it", async () => {
  const { person } = renderSharing();

  await person.click(await screen.findByRole("button", { name: /Link kopieren\s?Zum Verschicken/u }));

  await expect(navigator.clipboard.readText()).resolves.toBe(address);
  expect(await screen.findByRole("button", { name: /Link kopiert/u })).toBeVisible();
});

test("a link the browser refuses to copy says so and points to the address shown", async () => {
  const { person } = renderSharing();
  const copy = await screen.findByRole("button", { name: /Link kopieren\s?Zum Verschicken/u });
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new DOMException("Denied", "NotAllowedError"));

  await person.click(copy);

  expect(
    await screen.findByRole("button", {
      name: /Link kopieren\s?Ging nicht – kopiere die Adresse unter dem QR-Code\./u,
    }),
  ).toBeVisible();
});

test("the Owner downloads the whole Printed Menu with one Menu Page per Bottle on the Menu", async () => {
  const { saved } = watchSavedFiles();
  server.use(menuHandlers.printedMenu("c1", "Gedruckte Karte Zuhause.pdf"));
  const { person } = renderSharing();

  await person.click(
    await screen.findByRole("button", { name: /Gedruckte Karte\s?Titelseite und 1 Kartenseite im A5-Format/u }),
  );

  await expect.poll(() => saved.map((file) => file.name)).toEqual(["Gedruckte Karte Zuhause.pdf"]);
});

test("the Owner downloads the Cover Page alone", async () => {
  const { saved } = watchSavedFiles();
  server.use(menuHandlers.coverPage("c1", "Titelseite Zuhause.pdf"));
  const { person } = renderSharing();

  await person.click(
    await screen.findByRole("button", { name: /Nur Titelseite\s?Mit Namen und QR-Code, zum Nachdrucken/u }),
  );

  await expect.poll(() => saved.map((file) => file.name)).toEqual(["Titelseite Zuhause.pdf"]);
});

test("the hint counts the Menu Pages of every Spirit Category", async () => {
  server.use(
    menuHandlers.menu(
      "c1",
      aMenu({
        sections: [
          { spiritCategory: "whisky", bottles: [aMenuBottle({ id: "w1" }), aMenuBottle({ id: "w2" })] },
          { spiritCategory: "gin", bottles: [aMenuBottle({ id: "g1" })] },
        ],
      }),
    ),
    menuHandlers.link("c1"),
  );
  renderWithProviders(<MenuSharing cabinetId="c1" />, { path: "/cabinets/c1/menu" });

  expect(await screen.findByText("Titelseite und 3 Kartenseiten im A5-Format")).toBeVisible();
});

test("a download in progress says so, and a failed one asks to try again", async () => {
  watchSavedFiles();
  server.use(
    http.get("*/api/menus/c1/printed-menu", async () => {
      await delay(50);
      return HttpResponse.json(
        { status: 404, title: "Not Found", code: "menus.not-found" },
        { status: 404, headers: { "Content-Type": "application/problem+json" } },
      );
    }),
  );
  const { person } = renderSharing();

  await person.click(await screen.findByRole("button", { name: /Gedruckte Karte/u }));

  expect(await screen.findByText("Wird erstellt …")).toBeVisible();
  expect(screen.getByRole("button", { name: /Gedruckte Karte/u })).toHaveAttribute("aria-busy", "true");
  expect(await screen.findByText("Das hat nicht geklappt. Versuch es bitte noch einmal.")).toBeVisible();
  expect(screen.getByRole("button", { name: /Gedruckte Karte/u })).toHaveAttribute("aria-busy", "false");
});

test("opening the Menu as a Guest asks for it again", async () => {
  server.use(menuHandlers.menu("c1"));
  const queryClient = answeredAWhileAgo(
    [["menus", "detail", "c1"], aMenu({ cabinetName: "Zuhause" })],
    [["menus", "link", "c1"], aMenuLink("c1")],
  );
  const asked = watchRequests();
  const { person } = renderWithProviders(<MenuSharing cabinetId="c1" />, { queryClient });

  await person.click(await screen.findByRole("link", { name: /Als Gast ansehen/u }));

  expect(asked).toEqual(["/api/menus/c1"]);
});
