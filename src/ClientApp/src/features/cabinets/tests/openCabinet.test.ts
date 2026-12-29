import { isNotFound } from "@tanstack/react-router";
import { HttpResponse, delay, http } from "msw";
import { afterEach, expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";
import { cabinetQueries } from "../cabinetQueries";
import { cabinetToOpen } from "../../../state/lastOpenedCabinet";
import { loadCabinets, openCabinet } from "../openCabinet";

const home = aCabinet({ id: "c1", name: "Zuhause" });
const office = aCabinet({ id: "c2", name: "Büro" });

afterEach(() => {
  localStorage.clear();
});

test("opening a Cabinet loads the list and remembers it as the one to open next time", async () => {
  server.use(cabinetHandlers.list([home, office]));
  const queryClient = createTestQueryClient();

  await openCabinet(queryClient, "c2");

  expect(queryClient.getQueryData(cabinetQueries.list().queryKey)).toEqual([home, office]);
  expect(cabinetToOpen([home, office])).toBe(office);
});

test("a Cabinet joined a moment ago on another device is found by asking once more", async () => {
  let asked = 0;
  server.use(
    http.get("*/api/cabinets", () => {
      asked += 1;
      return HttpResponse.json([home, office]);
    }),
  );
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.list().queryKey, [home]);

  await openCabinet(queryClient, "c2");

  expect(asked).toBe(1);
  expect(cabinetToOpen([home, office])).toBe(office);
});

test("an unknown Cabinet does not exist and is not remembered", async () => {
  server.use(cabinetHandlers.list([home]));

  await expect(openCabinet(createTestQueryClient(), "c2")).rejects.toSatisfy(isNotFound);
  expect(cabinetToOpen([home, office])).toBe(home);
});

test("any other failure stays a failure", async () => {
  server.use(http.get("*/api/cabinets", () => new HttpResponse(null, { status: 500 })));

  await expect(openCabinet(createTestQueryClient(), "c2")).rejects.toEqual(new AppError(500, undefined));
});

test("the Cabinets seen in an earlier visit are there at once, while the server is asked again", async () => {
  server.use(http.get("*/api/cabinets", () => delay("infinite")));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.list().queryKey, [home, office], { updatedAt: 0 });

  await expect(loadCabinets(queryClient)).resolves.toEqual([home, office]);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.fetchStatus).toBe("fetching");
});
