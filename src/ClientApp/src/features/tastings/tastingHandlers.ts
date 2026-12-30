import { HttpResponse, http } from "msw";
import type { Dram, ListedTasting, Tasting, TastingAllowance } from "../../apiClient/generated/data-contracts";

export function aDram(overrides: Partial<Dram> = {}): Dram {
  return {
    id: "d1",
    bottleId: "b1",
    available: true,
    photoUrl: null,
    name: "Lagavulin 16",
    producer: "Lagavulin",
    style: "Single Malt",
    country: "GB",
    region: "Islay",
    ageInYears: 16,
    alcoholByVolume: 43,
    smoke: "clear",
    richness: "rich",
    story: "Seit 1816 auf Islay gebrannt.",
    nose: "Torfrauch, Tang",
    palate: "Süß und salzig",
    finish: "Lang",
    ...overrides,
  };
}

export function aTasting(overrides: Partial<Tasting> = {}): Tasting {
  return {
    id: "t1",
    cabinetId: "c1",
    title: "Vom Obstgarten ans Lagerfeuer",
    thread: "Von hell nach rauchig.",
    tasters: 4,
    createdAt: "2026-12-01T18:00:00Z",
    completedAt: null,
    favouriteDramId: null,
    drams: [
      aDram({ id: "d1", bottleId: "b1", name: "Glenfiddich 12", smoke: "none", richness: "light" }),
      aDram({ id: "d2", bottleId: "b2" }),
    ],
    ...overrides,
  };
}

export function aListedTasting(overrides: Partial<ListedTasting> = {}): ListedTasting {
  return {
    id: "t1",
    title: "Vom Obstgarten ans Lagerfeuer",
    tasters: 4,
    createdAt: "2026-12-01T18:00:00Z",
    completedAt: null,
    drams: [
      { name: "Glenfiddich 12", photoUrl: null },
      { name: "Lagavulin 16", photoUrl: null },
    ],
    favouriteName: null,
    ...overrides,
  };
}

export function aTastingAllowance(overrides: Partial<TastingAllowance> = {}): TastingAllowance {
  return { remaining: 8, total: 10, month: "2026-12", ...overrides };
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { status, title: "Problem", code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

function answersWith(tasting: Tasting, received: unknown[], status = 200) {
  return async ({ request }: { request: Request }) => {
    received.push(await request.json());
    return HttpResponse.json(tasting, { status });
  };
}

export const tastingHandlers = {
  list: (cabinetId: string, tastings: ListedTasting[] = []) =>
    http.get(`*/api/cabinets/${cabinetId}/tastings`, () => HttpResponse.json(tastings)),
  detail: (tasting: Tasting = aTasting()) => http.get(`*/api/tastings/${tasting.id}`, () => HttpResponse.json(tasting)),
  notFound: (id: string) => http.get(`*/api/tastings/${id}`, () => problem(404, "tastings.not-found")),
  allowance: (allowance: TastingAllowance = aTastingAllowance()) =>
    http.get("*/api/tastings/allowance", () => HttpResponse.json(allowance)),
  suggests: (tasting: Tasting = aTasting(), received: unknown[] = []) =>
    http.post(`*/api/cabinets/${tasting.cabinetId}/tastings/suggested`, answersWith(tasting, received, 201)),
  refusesSuggesting: (cabinetId: string, code: string, status = 409) =>
    http.post(`*/api/cabinets/${cabinetId}/tastings/suggested`, () => problem(status, code)),
  losesTheSuggestion: (cabinetId: string) =>
    http.post(`*/api/cabinets/${cabinetId}/tastings/suggested`, () => HttpResponse.error()),
  linesUp: (tasting: Tasting = aTasting(), received: unknown[] = []) =>
    http.post(`*/api/cabinets/${tasting.cabinetId}/tastings`, answersWith(tasting, received, 201)),
  refusesLiningUp: (cabinetId: string, code: string, status = 409) =>
    http.post(`*/api/cabinets/${cabinetId}/tastings`, () => problem(status, code)),
  setsLineUp: (tasting: Tasting = aTasting(), received: unknown[] = []) =>
    http.put(`*/api/tastings/${tasting.id}/line-up`, answersWith(tasting, received)),
  refusesLineUp: (id: string, code: string, status = 409) =>
    http.put(`*/api/tastings/${id}/line-up`, () => problem(status, code)),
  completes: (tasting: Tasting = aTasting(), received: unknown[] = []) =>
    http.put(`*/api/tastings/${tasting.id}/completion`, answersWith(tasting, received)),
  refusesCompletion: (id: string, code: string, status = 409) =>
    http.put(`*/api/tastings/${id}/completion`, () => problem(status, code)),
  deletes: (id: string, deleted: string[] = []) =>
    http.delete(`*/api/tastings/${id}`, () => {
      deleted.push(id);
      return new HttpResponse(null, { status: 204 });
    }),
  refusesDeletion: (id: string) => http.delete(`*/api/tastings/${id}`, () => problem(404, "tastings.not-found")),
};
