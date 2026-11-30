import type { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test } from "vitest";
import type { Cabinet } from "../../../apiClient/generated/data-contracts";
import { cabinetToOpen, rememberOpenedCabinet } from "../../../state/lastOpenedCabinet";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { anOwner, authHandlers } from "../authHandlers";
import { authMutations } from "../authMutations";

const credentials = { username: "niko", password: "correct horse battery" };
const home: Cabinet = { id: "c1", name: "Zuhause" };
const office: Cabinet = { id: "c2", name: "Büro" };

afterEach(() => {
  localStorage.clear();
});

const sessionChanges = [
  {
    flow: "signing out",
    start: (queryClient: QueryClient) => {
      server.use(authHandlers.signsOut());
      return renderMutation(queryClient, authMutations.signOut(queryClient)).result.current.mutateAsync();
    },
  },
  {
    flow: "deleting the account",
    start: (queryClient: QueryClient) => {
      server.use(authHandlers.deletesAccount());
      return renderMutation(queryClient, authMutations.deleteAccount(queryClient)).result.current.mutateAsync(
        "florian",
      );
    },
  },
  {
    flow: "another Owner signing in",
    start: (queryClient: QueryClient) => {
      server.use(authHandlers.signsIn(), authHandlers.signedIn(anOwner({ username: "niko" })));
      return renderMutation(queryClient, authMutations.signIn(queryClient)).result.current.mutateAsync(credentials);
    },
  },
  {
    flow: "a new Owner registering",
    start: (queryClient: QueryClient) => {
      server.use(authHandlers.registers(), authHandlers.signedIn(anOwner({ username: "niko" })));
      return renderMutation(queryClient, authMutations.register(queryClient)).result.current.mutateAsync({
        ...credentials,
        bootstrapCode: "the bootstrap code",
      });
    },
  },
];

test.each(sessionChanges)("$flow forgets which Cabinet was opened last on this device", async ({ start }) => {
  rememberOpenedCabinet("c2");

  await start(createTestQueryClient());

  expect(cabinetToOpen([home, office])).toBe(home);
});
