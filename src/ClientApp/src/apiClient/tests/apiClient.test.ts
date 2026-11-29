import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../testing/server";
import { statusApi } from "../apiClient";

test("the API is called on the origin the app was served from", async () => {
  server.use(
    http.get(new URL("/api/status", globalThis.location.origin).href, () =>
      HttpResponse.json({ version: "1.4.0+3f2a9c1", schema: "20261129212639_InitialSchema" }),
    ),
  );

  const { data: status } = await statusApi.getStatus();

  expect(status).toEqual({ version: "1.4.0+3f2a9c1", schema: "20261129212639_InitialSchema" });
});
