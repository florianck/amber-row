import { expect, test } from "vitest";
import { authQueries } from "../../features/auth/authQueries";
import { autofillQueries } from "../../features/autofill/autofillQueries";
import { bottleQueries } from "../../features/bottles/bottleQueries";
import { cabinetQueries } from "../../features/cabinets/cabinetQueries";
import { menuQueries } from "../../features/menus/menuQueries";
import { statusQueries } from "../../features/status/statusQueries";
import { tastingQueries } from "../../features/tastings/tastingQueries";

const features = {
  authQueries,
  autofillQueries,
  bottleQueries,
  cabinetQueries,
  menuQueries,
  statusQueries,
  tastingQueries,
};

const queries = Object.entries(features).flatMap(([feature, factories]) =>
  Object.entries(factories).flatMap(([name, factory]: [string, unknown]) => {
    const options: unknown =
      typeof factory === "function" ? Reflect.apply(factory, undefined, ["an id", "another id"]) : factory;
    return typeof options === "object" && options !== null && "queryFn" in options
      ? [[`${feature}.${name}`, options] as const]
      : [];
  }),
);

test("every query of every feature is checked", () => {
  expect(queries).toHaveLength(17);
});

test.each(queries)("%s states how long it is fresh", (_, options) => {
  expect(options).toHaveProperty("staleTime");
});
