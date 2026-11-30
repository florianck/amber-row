import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { MenuSharing } from "../MenuSharing";
import { PrintedMenuComingSoon } from "../PrintedMenuComingSoon";
import { aMenu, aMenuLink, menuHandlers } from "../menuHandlers";

const address = "https://amber-row.vercel.app/menu/c1";

function renderSharing() {
  server.use(
    menuHandlers.menu("c1", aMenu({ cabinetName: "Zuhause" })),
    menuHandlers.link("c1", aMenuLink("c1", { address, qrCode: { size: 29, path: "M4,4h7v1h-7z" } })),
  );
  return renderWithProviders(<MenuSharing cabinetId="c1" printedMenu={<PrintedMenuComingSoon />} />, {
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
  ).toHaveAttribute("href", "/menu/c1");
});

test("the Owner copies the Menu link to send it", async () => {
  const { person } = renderSharing();

  await person.click(await screen.findByRole("button", { name: /Link kopieren\s?Zum Verschicken/u }));

  await expect(navigator.clipboard.readText()).resolves.toBe(address);
  expect(await screen.findByRole("button", { name: /Link kopiert/u })).toBeVisible();
});

test("the Printed Menu is announced as coming soon", async () => {
  renderSharing();

  expect(await screen.findByText("Gedruckte Karte")).toBeVisible();
  expect(screen.getByText("Titelseite und Kartenseiten im A5-Format · Kommt bald")).toBeVisible();
});
