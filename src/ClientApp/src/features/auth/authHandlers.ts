import { HttpResponse, http } from "msw";
import type {
  CreatedInvitation,
  Invitation,
  NewRecoveryCode,
  Owner,
  Registration,
} from "../../apiClient/generated/data-contracts";

export function anOwner(overrides: Partial<Owner> = {}): Owner {
  return { id: "5f0c2a54-8a8e-4c55-9a39-2f7d3c4b8e01", username: "florian", ...overrides };
}

export function aRegistration(overrides: Partial<Registration> = {}): Registration {
  return { owner: anOwner(), recoveryCode: "7KQ2M-X9D4P-HT3VW-R8N6B", ...overrides };
}

export function anInvitation(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: "0b9d7c1e-3f4a-4e2b-9c8d-7a6b5c4d3e21",
    status: "open",
    expiresAt: "2026-12-06T19:00:00Z",
    accepter: null,
    ...overrides,
  };
}

export function aCreatedInvitation(overrides: Partial<CreatedInvitation> = {}): CreatedInvitation {
  return {
    id: "6c1f2e3d-4b5a-4978-8a6b-5c4d3e2f1a09",
    token: "q8Zt3XwR7mN2vB5kL9pQ1g",
    expiresAt: "2026-12-06T19:00:00Z",
    ...overrides,
  };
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
  invitations: (invitations: Invitation[] = []) =>
    http.get("*/api/auth/invitations", () => HttpResponse.json(invitations)),
  createsInvitation: (invitation: CreatedInvitation = aCreatedInvitation()) =>
    http.post("*/api/auth/invitations", () => HttpResponse.json(invitation, { status: 201 })),
  refusesInvitation: (code = "auth.invitation-limit-reached") =>
    http.post("*/api/auth/invitations", () => problem(409, code)),
  withdrawsInvitation: () => http.delete("*/api/auth/invitations/:id", () => new HttpResponse(null, { status: 204 })),
  refusesWithdrawal: (code = "auth.invitation-not-open") =>
    http.delete("*/api/auth/invitations/:id", () => problem(409, code)),
  resetsPassword: (recoveryCode: string) =>
    http.post("*/api/auth/password-reset", () => HttpResponse.json<NewRecoveryCode>({ recoveryCode })),
  refusesPasswordReset: (code: string, status = 401) =>
    http.post("*/api/auth/password-reset", () => problem(status, code)),
  signsOut: () => http.post("*/api/auth/sign-out", () => new HttpResponse(null, { status: 204 })),
};
