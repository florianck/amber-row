import { HttpResponse, http } from "msw";
import type { Menu, MenuBottle, MenuLink } from "../../apiClient/generated/data-contracts";

export function aMenuBottle(overrides: Partial<MenuBottle> = {}): MenuBottle {
  return {
    id: "8a1b2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
    name: "Metaxa 12 Stars",
    producer: "Metaxa",
    spiritCategory: "brandy-and-cognac",
    style: "Amber Spirit",
    country: "GR",
    region: "Attika",
    ageInYears: 12,
    alcoholByVolume: 40,
    volumeInMillilitres: 700,
    photoUrl: null,
    description: "Griechischer Brandy, vermählt mit Muskatwein aus Samos und Rosenblättern.",
    nose: "Honig, Rosenblätter, Rosinen",
    palate: "Weich, Karamell, Eiche, Muskat",
    finish: "Mittellang, warm und süß",
    ...overrides,
  };
}

export function aMenu(overrides: Partial<Menu> = {}): Menu {
  return {
    cabinetName: "Zuhause",
    sections: [{ spiritCategory: "brandy-and-cognac", bottles: [aMenuBottle()] }],
    ...overrides,
  };
}

export function aMenuLink(cabinetId: string, overrides: Partial<MenuLink> = {}): MenuLink {
  return {
    address: `https://amber-row.vercel.app/menu/${cabinetId}`,
    qrCode: { size: 29, path: "M4,4h7v7h-7z" },
    ...overrides,
  };
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { status, title: "Problem", code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export const menuHandlers = {
  menu: (cabinetId: string, menu: Menu = aMenu()) =>
    http.get(`*/api/menus/${cabinetId}`, () => HttpResponse.json(menu)),
  notFound: (cabinetId: string) => http.get(`*/api/menus/${cabinetId}`, () => problem(404, "menus.not-found")),
  link: (cabinetId: string, link: MenuLink = aMenuLink(cabinetId)) =>
    http.get(`*/api/menus/${cabinetId}/link`, () => HttpResponse.json(link)),
  printedMenu: (cabinetId: string, fileName: string) => printed(`*/api/menus/${cabinetId}/printed-menu`, fileName),
  coverPage: (cabinetId: string, fileName: string) => printed(`*/api/menus/${cabinetId}/cover-page`, fileName),
  menuPage: (bottleId: string, fileName: string) => printed(`*/api/bottles/${bottleId}/menu-page`, fileName),
  refusesPrinting: (path: string, code: string) => http.get(`*${path}`, () => problem(404, code)),
};

function printed(path: string, fileName: string) {
  return http.get(path, () =>
    HttpResponse.text("%PDF-1.4", {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      },
    }),
  );
}
