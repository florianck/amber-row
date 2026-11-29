import { HttpResponse, http } from "msw";
import type { NewRecoveryCode, Owner, Registration } from "../../apiClient/generated/data-contracts";

export function anOwner(overrides: Partial<Owner> = {}): Owner {
  return { id: "5f0c2a54-8a8e-4c55-9a39-2f7d3c4b8e01", username: "florian", ...overrides };
}

export function aRegistration(overrides: Partial<Registration> = {}): Registration {
  return { owner: anOwner(), recoveryCode: "7KQ2M-X9D4P-HT3VW-R8N6B", ...overrides };
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { status, title: "Problem", code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export const authHandlers = {
  signedIn: (owner: Owner = anOwner()) => http.get("*/api/auth/me", () => HttpResponse.json(owner)),
  signedOut: () => http.get("*/api/auth/me", () => problem(401, "auth.signed-out")),
  registers: (registration: Registration = aRegistration()) =>
    http.post("*/api/auth/register", () => HttpResponse.json(registration)),
  refusesRegistration: (code: string, status = 403) => http.post("*/api/auth/register", () => problem(status, code)),
  signsIn: () => http.post("*/api/auth/sign-in", () => new HttpResponse(null, { status: 204 })),
  refusesSignIn: () => http.post("*/api/auth/sign-in", () => problem(401, "auth.credentials-wrong")),
  resetsPassword: (recoveryCode: string) =>
    http.post("*/api/auth/password-reset", () => HttpResponse.json<NewRecoveryCode>({ recoveryCode })),
  refusesPasswordReset: (code: string, status = 401) =>
    http.post("*/api/auth/password-reset", () => problem(status, code)),
  signsOut: () => http.post("*/api/auth/sign-out", () => new HttpResponse(null, { status: 204 })),
};
