import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aMenu, aMenuLink } from "../../menus/menuHandlers";
import { menuQueries } from "../../menus/menuQueries";
import { cabinetHandlers } from "../cabinetHandlers";
import { cabinetMutations } from "../cabinetMutations";

test("renaming a Cabinet refetches its Menu, which shows the name to Guests", async () => {
  server.use(cabinetHandlers.renamesAsNamed());
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(menuQueries.detail("c1").queryKey, aMenu({ cabinetName: "Büro" }));
  queryClient.setQueryData(menuQueries.detail("c2").queryKey, aMenu());
  const { result } = renderMutation(queryClient, cabinetMutations.rename(queryClient));

  await result.current.mutateAsync({ id: "c1", name: "Werkstatt" });

  expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menuQueries.detail("c2").queryKey)?.isInvalidated).toBe(false);
});

test("deleting a Cabinet forgets its Menu and its Menu link", async () => {
  server.use(cabinetHandlers.deletes("c1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(menuQueries.detail("c1").queryKey, aMenu());
  queryClient.setQueryData(menuQueries.link("c1").queryKey, aMenuLink("c1"));
  queryClient.setQueryData(menuQueries.detail("c2").queryKey, aMenu());
  const { result } = renderMutation(queryClient, cabinetMutations.delete(queryClient));

  await result.current.mutateAsync("c1");

  expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryState(menuQueries.link("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(menuQueries.detail("c2").queryKey)).toEqual(aMenu());
});
