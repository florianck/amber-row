import { persistQueryClientSave } from "@tanstack/react-query-persist-client";
import { expect, test } from "vitest";
import { offlineCache } from "../../../state/offlineCache";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { forgetOfflineDataAfterEach } from "../../../testing/forgetOfflineDataAfterEach";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { anOwner, authHandlers } from "../authHandlers";
import { authMutations } from "../authMutations";

forgetOfflineDataAfterEach();

const credentials = { username: "niko", password: "correct horse battery" };

async function aDeviceWithThePreviousOwnersCabinets() {
  const previous = createTestQueryClient();
  previous.setQueryData(["cabinets", "list"], ["Zuhause of florian"]);
  await persistQueryClientSave({ queryClient: previous, ...offlineCache.persistOptions });
  return createTestQueryClient();
}

function dataOnTheDevice() {
  return offlineCache.persistOptions.persister.restoreClient();
}

test("signing out removes the offline data from the device", async () => {
  server.use(authHandlers.signsOut());
  const queryClient = await aDeviceWithThePreviousOwnersCabinets();
  const { result } = renderMutation(queryClient, authMutations.signOut(queryClient));

  await result.current.mutateAsync();

  expect(await dataOnTheDevice()).toBeUndefined();
});

test("deleting the account removes the offline data from the device", async () => {
  server.use(authHandlers.deletesAccount());
  const queryClient = await aDeviceWithThePreviousOwnersCabinets();
  const { result } = renderMutation(queryClient, authMutations.deleteAccount(queryClient));

  await result.current.mutateAsync("florian");

  expect(await dataOnTheDevice()).toBeUndefined();
});

test("another Owner signing in removes the previous Owner's offline data from the device", async () => {
  server.use(authHandlers.signsIn(), authHandlers.signedIn(anOwner({ username: "niko" })));
  const queryClient = await aDeviceWithThePreviousOwnersCabinets();
  const { result } = renderMutation(queryClient, authMutations.signIn(queryClient));

  await result.current.mutateAsync(credentials);

  expect(await dataOnTheDevice()).toBeUndefined();
});

test("a new Owner registering removes the previous Owner's offline data from the device", async () => {
  server.use(authHandlers.registers(), authHandlers.signedIn(anOwner({ username: "niko" })));
  const queryClient = await aDeviceWithThePreviousOwnersCabinets();
  const { result } = renderMutation(queryClient, authMutations.register(queryClient));

  await result.current.mutateAsync({ ...credentials, bootstrapCode: "the bootstrap code" });

  expect(await dataOnTheDevice()).toBeUndefined();
});

test("a refused sign-in leaves the offline data on the device", async () => {
  server.use(authHandlers.refusesSignIn());
  const queryClient = await aDeviceWithThePreviousOwnersCabinets();
  const { result } = renderMutation(queryClient, authMutations.signIn(queryClient));

  await result.current.mutateAsync(credentials).catch(() => null);

  expect((await dataOnTheDevice())?.clientState.queries).toHaveLength(1);
});
