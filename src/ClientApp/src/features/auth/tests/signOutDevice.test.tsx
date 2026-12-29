import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { lastShownDram, rememberShownDram } from "../../../state/lastShownDram";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { authMutations } from "../authMutations";

test("signing out forgets the step of a Tasting on this device", async () => {
  server.use(http.post("*/api/auth/sign-out", () => new HttpResponse(null, { status: 204 })));
  const queryClient = createTestQueryClient();
  rememberShownDram("t1", 2);
  const { result } = renderMutation(queryClient, authMutations.signOut(queryClient));

  await result.current.mutateAsync();

  expect(lastShownDram("t1")).toBeUndefined();
});
