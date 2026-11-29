import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";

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
