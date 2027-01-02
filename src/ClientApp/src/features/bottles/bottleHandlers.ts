import { HttpResponse, http } from "msw";
import type { Bottle, ListedBottle } from "../../apiClient/generated/data-contracts";

export function aBottle(overrides: Partial<Bottle> = {}): Bottle {
  return {
    id: "8a1b2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
    cabinetId: "3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f",
    name: "Metaxa 12 Stars",
    producer: "Metaxa",
    spiritCategory: "brandy-and-cognac",
    style: "Amber Spirit",
    country: "GR",
    region: "Attika",
    ageInYears: 12,
    alcoholByVolume: 40,
    volumeInMillilitres: 700,
    privateNote: "Geschenk von Niko, Athen 2025.",
    stock: 1,
    offMenu: false,
    finished: false,
    onMenu: true,
    proofs: [],
    photos: [],
    sourceLanguage: "de",
    texts: [
      {
        language: "de",
        description: "Griechischer Brandy, vermählt mit Muskatwein aus Samos und Rosenblättern.",
        nose: "Honig, Rosenblätter, Rosinen",
        palate: "Weich, Karamell, Eiche, Muskat",
        finish: "Mittellang, warm und süß",
      },
    ],
    ...overrides,
  };
}

export function aListedBottle(overrides: Partial<ListedBottle> = {}): ListedBottle {
  return {
    id: "8a1b2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
    name: "Metaxa 12 Stars",
    spiritCategory: "brandy-and-cognac",
    style: "Amber Spirit",
    ageInYears: 12,
    alcoholByVolume: 40,
    offMenu: false,
    finished: false,
    onMenu: true,
    photoUrl: null,
    ...overrides,
  };
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { status, title: "Problem", code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export const bottleHandlers = {
  list: (cabinetId: string, bottles: ListedBottle[] = []) =>
    http.get(`*/api/cabinets/${cabinetId}/bottles`, () => HttpResponse.json(bottles)),
  detail: (bottle: Bottle = aBottle()) => http.get(`*/api/bottles/${bottle.id}`, () => HttpResponse.json(bottle)),
  notFound: (id: string) => http.get(`*/api/bottles/${id}`, () => problem(404, "bottles.not-found")),
  adds: (added: Bottle = aBottle(), received: unknown[] = []) =>
    http.post(`*/api/cabinets/${added.cabinetId}/bottles`, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(added, { status: 201 });
    }),
  edits: (edited: Bottle = aBottle(), received: unknown[] = []) =>
    http.patch(`*/api/bottles/${edited.id}`, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(edited);
    }),
  refusesEditing: (id: string, code: string, status = 400) =>
    http.patch(`*/api/bottles/${id}`, () => problem(status, code)),
  deletes: (id: string, deleted: string[] = []) =>
    http.delete(`*/api/bottles/${id}`, () => {
      deleted.push(id);
      return new HttpResponse(null, { status: 204 });
    }),
  refusesDeletion: (id: string) => http.delete(`*/api/bottles/${id}`, () => problem(404, "bottles.not-found")),
  refusesAdding: (cabinetId: string, code: string, status = 400) =>
    http.post(`*/api/cabinets/${cabinetId}/bottles`, () => problem(status, code)),
  storesPhoto: (key: string, received: File[] = []) =>
    http.post("*/api/photos", async ({ request }) => {
      const photo = (await request.formData()).get("photo");
      if (photo !== null && typeof photo !== "string") {
        received.push(photo);
      }
      return HttpResponse.json({ key }, { status: 201 });
    }),
  refusesPhoto: (code: string, status = 400, received: File[] = []) =>
    http.post("*/api/photos", async ({ request }) => {
      const photo = (await request.formData()).get("photo");
      if (photo !== null && typeof photo !== "string") {
        received.push(photo);
      }
      return problem(status, code);
    }),
  addsPhoto: (changed: Bottle, received: unknown[] = []) =>
    http.post(`*/api/bottles/${changed.id}/photos`, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(changed);
    }),
  marksMainPhoto: (changed: Bottle, received: unknown[] = []) =>
    http.put(`*/api/bottles/${changed.id}/main-photo`, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(changed);
    }),
  removesPhoto: (changed: Bottle, removed: string[] = []) =>
    http.delete(`*/api/bottles/${changed.id}/photos/:key`, ({ params }) => {
      removed.push(String(params["key"]));
      return HttpResponse.json(changed);
    }),
  replacesPhoto: (changed: Bottle, received: { key: string; body: unknown }[] = []) =>
    http.put(`*/api/bottles/${changed.id}/photos/:key`, async ({ params, request }) => {
      received.push({ key: String(params["key"]), body: await request.json() });
      return HttpResponse.json(changed);
    }),
  refusesPhotoReplacement: (id: string, code: string, status = 400) =>
    http.put(`*/api/bottles/${id}/photos/:key`, () => problem(status, code)),
  servesPhotos: (loaded: string[] = []) =>
    http.get("http://localhost:9000/photos/:key", ({ params }) => {
      loaded.push(String(params["key"]));
      return new HttpResponse(new Uint8Array([0xff, 0xd8, 0xff]), { headers: { "Content-Type": "image/jpeg" } });
    }),
  refusesPhotoChange: (id: string, code: string, status = 400) =>
    http.post(`*/api/bottles/${id}/photos`, () => problem(status, code)),
};
