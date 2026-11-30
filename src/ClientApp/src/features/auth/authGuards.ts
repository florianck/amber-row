import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { authQueries } from "./authQueries";

export async function onlyWhenSignedOut(queryClient: QueryClient): Promise<void> {
  if ((await queryClient.query(authQueries.me())) !== null) {
    redirect({ to: "/", throw: true });
  }
}

export async function onlyWhenSignedIn(queryClient: QueryClient): Promise<void> {
  if ((await queryClient.query(authQueries.me())) === null) {
    redirect({ to: "/sign-in", throw: true });
  }
}
