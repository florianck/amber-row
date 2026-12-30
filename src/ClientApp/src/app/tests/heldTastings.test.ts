import { waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { anOwner } from "../../features/auth/authHandlers";
import { aListedTasting, aTasting, tastingHandlers } from "../../features/tastings/tastingHandlers";
import { tastingQueries } from "../../features/tastings/tastingQueries";
import { lastShownDram, rememberShownDram } from "../../state/lastShownDram";
import { server } from "../../testing/server";
import { aWatchedClient, me, signedInWithData } from "./watchedClient";

const tasting = tastingQueries.detail("t1").queryKey;
const list = tastingQueries.list("c1").queryKey;

test("another Owner signing in removes the first one's Tastings and step", async () => {
  const { queryClient, reload } = await signedInWithData();
  queryClient.setQueryData(tasting, aTasting());
  rememberShownDram("t1", 2);

  queryClient.setQueryData(me, anOwner({ id: "anna", username: "anna" }));

  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(queryClient.getQueryData(tasting)).toBeUndefined();
  expect(lastShownDram("t1")).toBeUndefined();
});

test("a device that only holds Tastings is cleared when nobody turns out to be signed in", async () => {
  const { queryClient, reload } = aWatchedClient();
  queryClient.setQueryData(tasting, aTasting());

  queryClient.setQueryData(me, null);

  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(queryClient.getQueryData(tasting)).toBeUndefined();
});

test("a Tasting deleted elsewhere is removed and the lists are marked", async () => {
  const { queryClient } = aWatchedClient();
  queryClient.setQueryData(tasting, aTasting());
  queryClient.setQueryData(list, [aListedTasting()]);
  server.use(tastingHandlers.notFound("t1"));

  await queryClient.query({ ...tastingQueries.detail("t1"), staleTime: 0 }).catch(() => null);

  await waitFor(() => {
    expect(queryClient.getQueryData(tasting)).toBeUndefined();
  });
  expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
});
