import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { server } from "../../testing/server";
import { authApi } from "../apiClient";
import { AppError, callApi } from "../appError";

const credentials = { username: "florian", password: "correct horse battery" };

test("a successful call resolves to the response body", async () => {
  server.use(http.get("*/api/auth/me", () => HttpResponse.json({ id: "4b1c", username: "florian" })));

  await expect(callApi(authApi.getMe())).resolves.toEqual({ id: "4b1c", username: "florian" });
});

test("a problem response becomes an app error with its status and error code", async () => {
  server.use(
    http.post("*/api/auth/sign-in", () =>
      HttpResponse.json(
        { status: 401, title: "Unauthorized", code: "auth.credentials-wrong" },
        { status: 401, headers: { "Content-Type": "application/problem+json" } },
      ),
    ),
  );

  const error = await callApi(authApi.signIn(credentials)).catch((thrown: unknown) => thrown);

  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ status: 401, code: "auth.credentials-wrong" });
});

test("a failed response without a problem is an app error without an error code", async () => {
  server.use(http.post("*/api/auth/sign-in", () => new HttpResponse("Bad gateway", { status: 502 })));

  const error = await callApi(authApi.signIn(credentials)).catch((thrown: unknown) => thrown);

  expect(error).toMatchObject({ status: 502, code: undefined });
});

test("a call that never reached the server is not turned into an app error", async () => {
  server.use(http.post("*/api/auth/sign-in", () => HttpResponse.error()));

  const error = await callApi(authApi.signIn(credentials)).catch((thrown: unknown) => thrown);

  expect(error).toBeInstanceOf(TypeError);
});
