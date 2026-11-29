import { isRedirect } from "@tanstack/react-router";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { authHandlers } from "../authHandlers";
import { onlyWhenSignedOut } from "../authGuards";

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
