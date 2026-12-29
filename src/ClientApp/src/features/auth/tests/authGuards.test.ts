import { onlineManager } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { delay, http } from "msw";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { onlyWhenSignedIn, onlyWhenSignedOut, ownerToShow } from "../authGuards";
import { anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";

test("a signed-out visitor may open the page", async () => {
  server.use(authHandlers.signedOut());

  await expect(onlyWhenSignedOut(createTestQueryClient())).resolves.toBeUndefined();
});

test("a signed-in Owner is sent to the start page instead", async () => {
  server.use(authHandlers.signedIn());

  const redirected: unknown = await onlyWhenSignedOut(createTestQueryClient()).catch((thrown: unknown) => thrown);

  expect(isRedirect(redirected)).toBe(true);
  expect(redirected).toMatchObject({ options: { to: "/" } });
});

test("a page for Owners lets a signed-in Owner in", async () => {
  server.use(authHandlers.signedIn());

  await expect(onlyWhenSignedIn(createTestQueryClient())).resolves.toBeUndefined();
});

test("a page for Owners sends a signed-out visitor to signing in", async () => {
  server.use(authHandlers.signedOut());

  const redirected: unknown = await onlyWhenSignedIn(createTestQueryClient()).catch((thrown: unknown) => thrown);

  expect(isRedirect(redirected)).toBe(true);
  expect(redirected).toMatchObject({ options: { to: "/sign-in" } });
});

test("offline, a page for Owners opens from what the device holds, without asking the server", async () => {
  onlineManager.setOnline(false);

  await expect(onlyWhenSignedIn(createTestQueryClient())).resolves.toBeUndefined();
});

test("offline, a page for visitors opens without asking the server", async () => {
  onlineManager.setOnline(false);

  await expect(onlyWhenSignedOut(createTestQueryClient())).resolves.toBeUndefined();
});

test("the Owner to show is the signed-in one", async () => {
  server.use(authHandlers.signedIn(anOwner({ username: "niko" })));

  await expect(ownerToShow(createTestQueryClient())).resolves.toEqual(anOwner({ username: "niko" }));
});

test("offline, no Owner is shown, as the server cannot be asked", async () => {
  onlineManager.setOnline(false);

  await expect(ownerToShow(createTestQueryClient())).resolves.toBeNull();
});

test("a page for Owners lets an Owner known from before this visit through at once, while the server is asked again", async () => {
  server.use(http.get("*/api/auth/me", () => delay("infinite")));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.me().queryKey, anOwner(), { updatedAt: 0 });

  await expect(onlyWhenSignedIn(queryClient)).resolves.toBeUndefined();
  expect(queryClient.getQueryState(authQueries.me().queryKey)?.fetchStatus).toBe("fetching");
});
