import { QueryObserver, type QueryClient } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { AppError } from "../../apiClient/appError";
import { aBottle, aListedBottle, bottleHandlers } from "../../features/bottles/bottleHandlers";
import { bottleQueries } from "../../features/bottles/bottleQueries";
import { cabinetQueries } from "../../features/cabinets/cabinetQueries";
import { server } from "../../testing/server";
import { aWatchedClient, detail, list, theCacheHasSpoken } from "./watchedClient";

function shown(queryClient: QueryClient) {
  return new QueryObserver(queryClient, { ...bottleQueries.detail("b1"), staleTime: Infinity }).subscribe(() => {});
}

test("a Bottle deleted elsewhere is removed, its lists are marked and the screen reloads", async () => {
  const { queryClient, reload } = aWatchedClient();
  queryClient.setQueryData(detail, aBottle({ id: "b1" }));
  queryClient.setQueryData(list, [aListedBottle({ id: "b1" })]);
  queryClient.setQueryData(cabinetQueries.list().queryKey, []);
  const leave = shown(queryClient);
  server.use(bottleHandlers.notFound("b1"));

  await queryClient.refetchQueries({ queryKey: detail });

  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(queryClient.getQueryData(detail)).toBeUndefined();
  expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
  leave();
});

test("a 404 behind the screen removes the data without reloading", async () => {
  const { queryClient, reload } = aWatchedClient();
  queryClient.setQueryData(detail, aBottle({ id: "b1" }));
  queryClient.setQueryData(list, [aListedBottle({ id: "b1" })]);
  server.use(bottleHandlers.notFound("b1"));

  await queryClient.query({ ...bottleQueries.detail("b1"), staleTime: 0 }).catch(() => null);

  await waitFor(() => {
    expect(queryClient.getQueryData(detail)).toBeUndefined();
  });
  expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
  expect(reload).not.toHaveBeenCalled();
});

test("a 404 on data never loaded changes nothing", async () => {
  const { queryClient, reload } = aWatchedClient();
  queryClient.setQueryData(list, [aListedBottle()]);
  server.use(bottleHandlers.notFound("b1"));

  await expect(queryClient.query(bottleQueries.detail("b1"))).rejects.toBeInstanceOf(AppError);
  await theCacheHasSpoken();

  expect(queryClient.getQueryState(list)?.isInvalidated).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});
