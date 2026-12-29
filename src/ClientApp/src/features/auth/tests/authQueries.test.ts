import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aReceivedInvitation, anInvitation, anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";
import { freshnessOf } from "../../../testing/freshnessOf";

test("me is the signed-in Owner", async () => {
  server.use(authHandlers.signedIn(anOwner({ username: "niko" })));

  await expect(createTestQueryClient().query(authQueries.me())).resolves.toEqual(anOwner({ username: "niko" }));
});

test("me is nobody when the visitor is signed out", async () => {
  server.use(authHandlers.signedOut());

  await expect(createTestQueryClient().query(authQueries.me())).resolves.toBeNull();
});

test("me fails when the server fails", async () => {
  server.use(http.get("*/api/auth/me", () => new HttpResponse(null, { status: 500 })));

  await expect(createTestQueryClient().query(authQueries.me())).rejects.toEqual(new AppError(500, undefined));
});

test("the invitations are the signed-in Owner's Invitations as the server lists them", async () => {
  const invitations = [anInvitation(), anInvitation({ id: "2", status: "accepted", accepter: "niko" })];
  server.use(authHandlers.invitations(invitations));

  await expect(createTestQueryClient().query(authQueries.invitations())).resolves.toEqual(invitations);
});

test("the invitations live under the auth key, so signing out forgets them", () => {
  expect(authQueries.invitations().queryKey).toEqual(["auth", "invitations"]);
});

test("the received invitations name who invited the signed-in Owner", async () => {
  const received = [aReceivedInvitation({ sender: null })];
  server.use(authHandlers.receivedInvitations(received));

  await expect(createTestQueryClient().query(authQueries.receivedInvitations())).resolves.toEqual(received);
  expect(authQueries.receivedInvitations().queryKey).toEqual(["auth", "receivedInvitations"]);
});

test.each([
  ["me", authQueries.me(), { staleTime: 300_000, refetchOnReturn: false, gcTime: Number.POSITIVE_INFINITY }],
  ["the sent Invitations", authQueries.invitations(), { staleTime: 30_000, refetchOnReturn: true }],
  ["the received Invitations", authQueries.receivedInvitations(), { staleTime: 300_000, refetchOnReturn: false }],
  ["a looked-up Invitation", authQueries.invitationLookup("t"), { staleTime: 60_000, refetchOnReturn: false }],
])("how long %s is fresh and whether a return to the app asks again", (_, options, freshness) => {
  expect(freshnessOf(options)).toEqual(freshness);
});
