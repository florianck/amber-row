import type { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aListedTasting, aTasting } from "../../tastings/tastingHandlers";
import { tastingQueries } from "../../tastings/tastingQueries";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { bottleMutations } from "../bottleMutations";

const list = tastingQueries.list("c1").queryKey;
const otherList = tastingQueries.list("c2").queryKey;
const detail = tastingQueries.detail("t1").queryKey;

test.each([
  [
    "editing",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, bottleMutations.edit(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        cabinetId: "c1",
        changes: {},
      }),
  ],
  [
    "deleting",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, bottleMutations.delete(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        cabinetId: "c1",
      }),
  ],
])("%s a Bottle marks every Tasting, which shows its photo and whether it is there", async (_, change) => {
  server.use(bottleHandlers.edits(aBottle({ id: "b1", cabinetId: "c2" })), bottleHandlers.deletes("b1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(list, [aListedTasting()]);
  queryClient.setQueryData(otherList, []);
  queryClient.setQueryData(detail, aTasting());

  await change(queryClient);

  for (const queryKey of [list, otherList, detail]) {
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
  }
});
