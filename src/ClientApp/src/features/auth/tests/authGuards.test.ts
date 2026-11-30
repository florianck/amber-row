import { isRedirect } from "@tanstack/react-router";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { authHandlers } from "../authHandlers";
import { onlyWhenSignedIn, onlyWhenSignedOut } from "../authGuards";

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
