import { afterEach, expect, test } from "vitest";
import { lastShownDram, rememberShownDram } from "../../../state/lastShownDram";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aListedTasting, aTasting } from "../../tastings/tastingHandlers";
import { tastingQueries } from "../../tastings/tastingQueries";
import { cabinetHandlers } from "../cabinetHandlers";
import { cabinetMutations } from "../cabinetMutations";

const gone = tastingQueries.detail("t1").queryKey;
const kept = tastingQueries.detail("t2").queryKey;

afterEach(() => {
  localStorage.clear();
});

test.each([
  ["t1", undefined],
  ["t2", 2],
])("deleting a Cabinet drops its Tastings, so the step in %s is %s", async (shown, step) => {
  server.use(cabinetHandlers.deletes("c1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(tastingQueries.list("c1").queryKey, [aListedTasting()]);
  queryClient.setQueryData(gone, aTasting({ id: "t1", cabinetId: "c1" }));
  queryClient.setQueryData(kept, aTasting({ id: "t2", cabinetId: "c2" }));
  rememberShownDram(shown, 2);
  const { result } = renderMutation(queryClient, cabinetMutations.delete(queryClient));

  await result.current.mutateAsync("c1");

  expect(queryClient.getQueryData(tastingQueries.list("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(gone)).toBeUndefined();
  expect(queryClient.getQueryData(kept)).toBeDefined();
  expect(lastShownDram(shown)).toBe(step);
});
