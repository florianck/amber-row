import { HttpResponse, http } from "msw";
import type { Cabinet, CabinetRename, Member, NewCabinet } from "../../apiClient/generated/data-contracts";

export function aCabinet(overrides: Partial<Cabinet> = {}): Cabinet {
  return { id: "3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f", name: "Zuhause", ...overrides };
}

export function aMember(overrides: Partial<Member> = {}): Member {
  return { ownerId: "7d1e2f3a-4b5c-4d6e-8f70-112233445566", username: "florian", isYou: true, ...overrides };
}

function isNamed(body: unknown): body is NewCabinet & CabinetRename {
  return typeof body === "object" && body !== null && "name" in body && typeof body.name === "string";
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { status, title: "Problem", code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export const cabinetHandlers = {
  list: (cabinets: Cabinet[] = []) => http.get("*/api/cabinets", () => HttpResponse.json(cabinets)),
  detail: (cabinet: Cabinet = aCabinet()) => http.get(`*/api/cabinets/${cabinet.id}`, () => HttpResponse.json(cabinet)),
  notFound: (id: string) => http.get(`*/api/cabinets/${id}`, () => problem(404, "cabinets.not-found")),
  createsAsNamed: (id = aCabinet().id) =>
    http.post("*/api/cabinets", async ({ request }) => {
      const body: unknown = await request.json();
      return isNamed(body)
        ? HttpResponse.json<Cabinet>({ id, name: body.name }, { status: 201 })
        : problem(400, "cabinets.name-required");
    }),
  refusesCreation: (code: string) => http.post("*/api/cabinets", () => problem(400, code)),
  renamesAsNamed: () =>
    http.patch<{ id: string }>("*/api/cabinets/:id", async ({ params, request }) => {
      const body: unknown = await request.json();
      return isNamed(body)
        ? HttpResponse.json<Cabinet>({ id: params.id, name: body.name })
        : problem(400, "cabinets.name-required");
    }),
  deletes: (id: string) => http.delete(`*/api/cabinets/${id}`, () => new HttpResponse(null, { status: 204 })),
  refusesDeletion: (id: string) => http.delete(`*/api/cabinets/${id}`, () => problem(404, "cabinets.not-found")),
  members: (id: string, members: Member[] = [aMember()]) =>
    http.get(`*/api/cabinets/${id}/members`, () => HttpResponse.json(members)),
  endsMembership: (id: string, ownerId: string) =>
    http.delete(`*/api/cabinets/${id}/members/${ownerId}`, () => new HttpResponse(null, { status: 204 })),
  refusesEndingMembership: (id: string, ownerId: string, code: string) =>
    http.delete(`*/api/cabinets/${id}/members/${ownerId}`, () =>
      problem(code === "cabinets.last-member" ? 409 : 404, code),
    ),
  refusesRename: (id: string, code: string) =>
    http.patch(`*/api/cabinets/${id}`, () => problem(code === "cabinets.not-found" ? 404 : 400, code)),
};
