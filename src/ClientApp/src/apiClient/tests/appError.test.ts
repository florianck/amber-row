import { isNotFound } from "@tanstack/react-router";
import { HttpResponse, http } from "msw";
import { expect, test, vi } from "vitest";
import { server } from "../../testing/server";
import { authApi } from "../apiClient";
import { AppError, callApi, orNotFound, problemMessageFrom, whenSignedOut } from "../appError";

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

test("a 404 while loading a page means the page is not found", async () => {
  await expect(orNotFound(Promise.reject(new AppError(404, "cabinets.not-found")))).rejects.toSatisfy(isNotFound);
});

test("any other failure while loading a page stays that failure", async () => {
  await expect(orNotFound(Promise.reject(new AppError(500, undefined)))).rejects.toEqual(new AppError(500, undefined));
});

test("a page that loads resolves to what it loaded", async () => {
  await expect(orNotFound(Promise.resolve("Zuhause"))).resolves.toBe("Zuhause");
});

const messages = { "cabinets.name-required": "validation.nameRequired" } as const;

test("a known problem code names its message", () => {
  expect(problemMessageFrom(messages, new AppError(400, "cabinets.name-required"))).toBe("validation.nameRequired");
});

test.each([
  ["an unknown code", new AppError(400, "cabinets.something-new")],
  ["no code", new AppError(500, undefined)],
  ["an inherited property name", new AppError(400, "toString")],
  ["not an app error", new TypeError("Failed to fetch")],
])("a problem with %s is unexpected", (_, error) => {
  expect(problemMessageFrom(messages, error)).toBe("errors.unexpected");
});

function unauthorized(code: string) {
  return HttpResponse.json(
    { status: 401, title: "Unauthorized", code },
    { status: 401, headers: { "Content-Type": "application/problem+json" } },
  );
}

test("a signed-out answer is reported, a wrong password is not", async () => {
  const signedOut = vi.fn<() => void>();
  whenSignedOut(signedOut);
  server.use(
    http.post("*/api/auth/sign-in", () => unauthorized("auth.credentials-wrong")),
    http.get("*/api/auth/me", () => unauthorized("auth.signed-out")),
  );

  await callApi(authApi.signIn(credentials)).catch(() => null);
  expect(signedOut).not.toHaveBeenCalled();

  await callApi(authApi.getMe()).catch(() => null);
  expect(signedOut).toHaveBeenCalledOnce();
});
