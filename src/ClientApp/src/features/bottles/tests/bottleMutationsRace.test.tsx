import type { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { deferred } from "../../../testing/deferred";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { menuQueries } from "../../menus/menuQueries";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { bottleMutations } from "../bottleMutations";
import { bottleQueries } from "../bottleQueries";

const detail = bottleQueries.detail("b1").queryKey;
const list = bottleQueries.list("c1").queryKey;
const menu = menuQueries.detail("c1").queryKey;
const before = aBottle({ id: "b1", cabinetId: "c1", name: "Before" });
const after = aBottle({ id: "b1", cabinetId: "c1", name: "After" });

const noMenu = { cabinetName: "Zuhause", sections: [] };

function refreshesFromBeforeTheChange(queryClient: QueryClient) {
  const { promise: afterTheChange, resolve: changeHappened } = deferred<null>();
  queryClient.setQueryData(detail, before);
  queryClient.setQueryData(list, []);
  queryClient.setQueryData(menu, noMenu);
  const running = [
    queryClient.query({ queryKey: detail, queryFn: () => afterTheChange.then(() => before) }),
    queryClient.query({ queryKey: list, queryFn: () => afterTheChange.then(() => []) }),
    queryClient.query({ queryKey: menu, queryFn: () => afterTheChange.then(() => noMenu) }),
  ];
  return async () => {
    changeHappened(null);
    await Promise.allSettled(running);
  };
}

test.each([
  [
    "editing a Bottle",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, bottleMutations.edit(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        cabinetId: "c1",
        changes: {},
      }),
  ],
  [
    "starring a photo",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, bottleMutations.markAsMainPhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        key: "k1",
      }),
  ],
  [
    "removing a photo",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, bottleMutations.removePhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        key: "k1",
      }),
  ],
  [
    "adding a Bottle",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, bottleMutations.add(queryClient)).result.current.mutateAsync({
        cabinetId: "c1",
        bottle: { name: "After", spiritCategory: "rum" },
      }),
  ],
])("%s is not undone by a refresh from before it", async (_, change) => {
  server.use(
    bottleHandlers.edits(after),
    bottleHandlers.marksMainPhoto(after),
    bottleHandlers.removesPhoto(after),
    bottleHandlers.adds(after),
  );
  const queryClient = createTestQueryClient();
  const answerTheRefreshes = refreshesFromBeforeTheChange(queryClient);

  await change(queryClient);
  await answerTheRefreshes();

  expect(queryClient.getQueryData(detail)).toEqual(after);
  expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menu)?.isInvalidated).toBe(true);
});

test("deleting a Bottle is not undone by a refresh from before it", async () => {
  server.use(bottleHandlers.deletes("b1"));
  const queryClient = createTestQueryClient();
  const answerTheRefreshes = refreshesFromBeforeTheChange(queryClient);
  const { result } = renderMutation(queryClient, bottleMutations.delete(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1" });
  await answerTheRefreshes();

  expect(queryClient.getQueryState(detail)).toBeUndefined();
  expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menu)?.isInvalidated).toBe(true);
});
