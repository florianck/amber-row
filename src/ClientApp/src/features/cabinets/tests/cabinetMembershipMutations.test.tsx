import { expect, test } from "vitest";
import { cabinetToOpen, rememberOpenedCabinet } from "../../../state/lastOpenedCabinet";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { authQueries } from "../../auth/authQueries";
import { bottleQueries } from "../../bottles/bottleQueries";
import { aCabinet, aMember, cabinetHandlers } from "../cabinetHandlers";
import { cabinetMutations } from "../cabinetMutations";
import { cabinetQueries } from "../cabinetQueries";

const somethingElse = ["menus", "neither cabinets nor bottles"] as const;

test("leaving a Cabinet forgets it, its Bottles and that it was opened last, and refetches the list", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  const home = aCabinet({ id: "c2", name: "Zuhause" });
  const you = aMember({ ownerId: "o1", isYou: true });
  server.use(cabinetHandlers.endsMembership("c1", "o1"));
  rememberOpenedCabinet("c1");
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.list().queryKey, [office, home]);
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  queryClient.setQueryData(somethingElse, "untouched");
  const { result } = renderMutation(queryClient, cabinetMutations.endMembership(queryClient));

  await result.current.mutateAsync({ cabinetId: "c1", member: you });

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(bottleQueries.list("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
  expect(cabinetToOpen([home, office])).toEqual(home);
  expect(queryClient.getQueryState(somethingElse)?.isInvalidated).toBe(false);
});

test("leaving a Cabinet keeps a different Cabinet as the one opened last", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  const home = aCabinet({ id: "c2", name: "Zuhause" });
  server.use(cabinetHandlers.endsMembership("c1", "o1"));
  rememberOpenedCabinet("c2");
  const queryClient = createTestQueryClient();
  const { result } = renderMutation(queryClient, cabinetMutations.endMembership(queryClient));

  await result.current.mutateAsync({ cabinetId: "c1", member: aMember({ ownerId: "o1", isYou: true }) });

  expect(cabinetToOpen([office, home])).toEqual(home);
});

test("removing another Member refetches the Members and keeps the Cabinet", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  server.use(cabinetHandlers.endsMembership("c1", "o2"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.members("c1").queryKey, [aMember()]);
  const { result } = renderMutation(queryClient, cabinetMutations.endMembership(queryClient));

  await result.current.mutateAsync({ cabinetId: "c1", member: aMember({ ownerId: "o2", isYou: false }) });

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(office);
  expect(queryClient.getQueryState(cabinetQueries.detail("c1").queryKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryState(cabinetQueries.members("c1").queryKey)?.isInvalidated).toBe(true);
});

test("leaving a Cabinet marks the sent Invitations, as yours into it are withdrawn", async () => {
  server.use(cabinetHandlers.endsMembership("c1", "o1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.invitations().queryKey, []);
  const { result } = renderMutation(queryClient, cabinetMutations.endMembership(queryClient));

  await result.current.mutateAsync({ cabinetId: "c1", member: aMember({ ownerId: "o1", isYou: true }) });

  expect(queryClient.getQueryState(authQueries.invitations().queryKey)?.isInvalidated).toBe(true);
});
