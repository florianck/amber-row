import { waitFor } from "@testing-library/react";
import { createStore, get } from "idb-keyval";
import { expect, test } from "vitest";
import { authApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { anOwner, authHandlers } from "../../features/auth/authHandlers";
import { cabinetToOpen, rememberOpenedCabinet } from "../../state/lastOpenedCabinet";
import { offlineCache } from "../../state/offlineCache";
import { server } from "../../testing/server";
import { aWatchedClient, askWhoIsSignedIn, list, me, signedInWithData, theCacheHasSpoken } from "./watchedClient";

test("a session ended elsewhere asks who is signed in, then clears memory and device", async () => {
  const { queryClient, reload } = await signedInWithData();
  offlineCache.keepReadableOffline(queryClient);
  await offlineCache.persistOptions.persister.persistClient({
    timestamp: Date.now(),
    buster: "",
    clientState: { mutations: [], queries: [] },
  });
  rememberOpenedCabinet("c1");
  server.use(authHandlers.signedOut());

  await callApi(authApi.getMe()).catch(() => null);

  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(queryClient.getQueryData(me)).toBeNull();
  expect(queryClient.getQueryData(list)).toBeUndefined();
  await expect(get("REACT_QUERY_OFFLINE_CACHE", createStore("amber-row", "offline-cache"))).resolves.toBeUndefined();
  expect(
    cabinetToOpen([
      { id: "c2", name: "Zuhause" },
      { id: "c1", name: "Büro" },
    ])?.id,
  ).toBe("c2");
});

test("data restored from the device is cleared when nobody turns out to be signed in", async () => {
  const { queryClient, reload } = aWatchedClient();
  queryClient.setQueryData(list, []);

  queryClient.setQueryData(me, null);

  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(queryClient.getQueryData(list)).toBeUndefined();
});

test("another Owner's answer clears the first one's data", async () => {
  const { queryClient, reload } = await signedInWithData();
  const anna = anOwner({ id: "anna", username: "anna" });

  queryClient.setQueryData(me, anna);

  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(queryClient.getQueryData(me)).toEqual(anna);
  expect(queryClient.getQueryData(list)).toBeUndefined();
});

test("the same Owner's answer keeps everything", async () => {
  const { queryClient, reload } = await signedInWithData();

  queryClient.setQueryData(me, anOwner({ id: "florian", username: "Florian" }));
  await theCacheHasSpoken();

  expect(reload).not.toHaveBeenCalled();
  expect(queryClient.getQueryData(list)).toBeDefined();
});

test("a visitor who was never signed in is left alone", async () => {
  const { queryClient, reload } = aWatchedClient();
  queryClient.setQueryData(["status", "current"], { version: "1" });
  server.use(authHandlers.signedOut());

  await askWhoIsSignedIn(queryClient);
  await theCacheHasSpoken();

  expect(reload).not.toHaveBeenCalled();
  expect(queryClient.getQueryData(["status", "current"])).toBeDefined();
});

test("signing out in the app is not a session ended elsewhere", async () => {
  const { queryClient, reload } = await signedInWithData();

  queryClient.clear();
  queryClient.setQueryData(me, null);
  await theCacheHasSpoken();

  expect(reload).not.toHaveBeenCalled();
});
