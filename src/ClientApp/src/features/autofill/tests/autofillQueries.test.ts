import { expect, test } from "vitest";
import { freshnessOf } from "../../../testing/freshnessOf";
import { autofillQueries } from "../autofillQueries";

test("the Autofill Allowance is fresh for five minutes, as every answered Autofill brings it", () => {
  expect(freshnessOf(autofillQueries.allowance())).toEqual({ staleTime: 300_000, refetchOnReturn: false });
});
