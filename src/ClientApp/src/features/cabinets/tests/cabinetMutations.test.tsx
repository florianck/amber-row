import { expect, test } from "vitest";
import { cabinetToOpen, rememberOpenedCabinet } from "../../../state/lastOpenedCabinet";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aBottle, aListedBottle, bottleHandlers } from "../../bottles/bottleHandlers";
import { bottleQueries } from "../../bottles/bottleQueries";
import { aCabinet, aMember, cabinetHandlers } from "../cabinetHandlers";
import { cabinetMutations } from "../cabinetMutations";
import { cabinetQueries } from "../cabinetQueries";

test("creating a Cabinet caches it and refetches the list that now holds it", async () => {
  const home = aCabinet({ id: "c1", name: "Zuhause" });
  server.use(cabinetHandlers.createsAsNamed("c1"), cabinetHandlers.list([home]));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.list().queryKey, []);
  const { result } = renderMutation(queryClient, cabinetMutations.create(queryClient));

  await expect(result.current.mutateAsync("Zuhause")).resolves.toEqual(home);

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(home);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
});

test("a refused Cabinet changes nothing cached", async () => {
  server.use(cabinetHandlers.refusesCreation("cabinets.name-required"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.list().queryKey, []);
  const { result } = renderMutation(queryClient, cabinetMutations.create(queryClient));

  await expect(result.current.mutateAsync(" ")).rejects.toMatchObject({ code: "cabinets.name-required" });

  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(false);
});

test("renaming a Cabinet caches the new name and refetches the lists", async () => {
  const renamed = aCabinet({ id: "c1", name: "Werkstatt" });
  server.use(cabinetHandlers.renamesAsNamed());
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, aCabinet({ id: "c1", name: "Büro" }));
  queryClient.setQueryData(cabinetQueries.list().queryKey, [aCabinet({ id: "c1", name: "Büro" })]);
  const { result } = renderMutation(queryClient, cabinetMutations.rename(queryClient));

  await expect(result.current.mutateAsync({ id: "c1", name: "Werkstatt" })).resolves.toEqual(renamed);

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(renamed);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
});

test("a refused rename keeps the cached name", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  server.use(cabinetHandlers.refusesRename("c1", "cabinets.name-too-long"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.list().queryKey, [office]);
  const { result } = renderMutation(queryClient, cabinetMutations.rename(queryClient));

  await expect(result.current.mutateAsync({ id: "c1", name: "x".repeat(41) })).rejects.toMatchObject({
    code: "cabinets.name-too-long",
  });

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(office);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(false);
});

test("deleting a Cabinet forgets it and its Bottles and refetches the list without it", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  const home = aCabinet({ id: "c2", name: "Zuhause" });
  server.use(cabinetHandlers.deletes("c1"), bottleHandlers.notFound("gone"));
  const queryClient = createTestQueryClient();
  await expect(queryClient.query(bottleQueries.detail("gone"))).rejects.toMatchObject({ status: 404 });
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.detail("c2").queryKey, home);
  queryClient.setQueryData(cabinetQueries.list().queryKey, [office, home]);
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, [aListedBottle({ id: "b1" })]);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, [aListedBottle({ id: "b2" })]);
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
  queryClient.setQueryData(bottleQueries.detail("b2").queryKey, aBottle({ id: "b2", cabinetId: "c2" }));
  const { result } = renderMutation(queryClient, cabinetMutations.delete(queryClient));

  await result.current.mutateAsync("c1");

  expect(queryClient.getQueryState(cabinetQueries.detail("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryState(bottleQueries.detail("b1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(cabinetQueries.detail("c2").queryKey)).toEqual(home);
  expect(queryClient.getQueryData(bottleQueries.list("c2").queryKey)).toEqual([aListedBottle({ id: "b2" })]);
  expect(queryClient.getQueryData(bottleQueries.detail("b2").queryKey)).toEqual(aBottle({ id: "b2", cabinetId: "c2" }));
  expect(queryClient.getQueryState(cabinetQueries.detail("c2").queryKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
});

test("a refused deletion keeps everything cached", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  server.use(cabinetHandlers.refusesDeletion("c1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.list().queryKey, [office]);
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, [aListedBottle({ id: "b1" })]);
  const { result } = renderMutation(queryClient, cabinetMutations.delete(queryClient));

  await expect(result.current.mutateAsync("c1")).rejects.toMatchObject({ code: "cabinets.not-found" });

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(office);
  expect(queryClient.getQueryData(bottleQueries.list("c1").queryKey)).toEqual([aListedBottle({ id: "b1" })]);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(false);
});

test("leaving a Cabinet forgets it, its Bottles and that it was opened last, and refetches what remains", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  const home = aCabinet({ id: "c2", name: "Zuhause" });
  const you = aMember({ ownerId: "o1", isYou: true });
  server.use(cabinetHandlers.endsMembership("c1", "o1"));
  rememberOpenedCabinet("c1");
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.list().queryKey, [office, home]);
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, [aListedBottle({ id: "b1" })]);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, [aListedBottle({ id: "b2" })]);
  const { result } = renderMutation(queryClient, cabinetMutations.endMembership(queryClient));

  await result.current.mutateAsync({ cabinetId: "c1", member: you });

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(bottleQueries.list("c1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(true);
  expect(cabinetToOpen([home, office])).toEqual(home);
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
  expect(queryClient.getQueryState(cabinetQueries.members("c1").queryKey)?.isInvalidated).toBe(true);
});
