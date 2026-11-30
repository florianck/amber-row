import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";
import { cabinetQueries } from "../cabinetQueries";

const home = aCabinet({ id: "c1", name: "Zuhause" });
const office = aCabinet({ id: "c2", name: "Büro" });

test("the list is the signed-in Owner's Cabinets as the server lists them", async () => {
  server.use(cabinetHandlers.list([office, home]));

  await expect(createTestQueryClient().query(cabinetQueries.list())).resolves.toEqual([office, home]);
});

test("the detail is one Cabinet by its id", async () => {
  server.use(cabinetHandlers.detail(home));

  await expect(createTestQueryClient().query(cabinetQueries.detail("c1"))).resolves.toEqual(home);
});

test("a Cabinet the server does not find fails as not found", async () => {
  server.use(cabinetHandlers.notFound("c9"));

  await expect(createTestQueryClient().query(cabinetQueries.detail("c9"))).rejects.toEqual(
    new AppError(404, "cabinets.not-found"),
  );
});

test("the keys go from all Cabinets to lists and details, so each level invalidates what is below it", () => {
  expect(cabinetQueries.all).toEqual(["cabinets"]);
  expect(cabinetQueries.lists()).toEqual(["cabinets", "list"]);
  expect(cabinetQueries.list().queryKey).toEqual(["cabinets", "list"]);
  expect(cabinetQueries.details()).toEqual(["cabinets", "detail"]);
  expect(cabinetQueries.detail("c1").queryKey).toEqual(["cabinets", "detail", "c1"]);
});
