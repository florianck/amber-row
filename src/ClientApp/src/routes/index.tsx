import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "../features/auth/Landing";
import { OwnerHome } from "../features/auth/OwnerHome";
import { authQueries } from "../features/auth/authQueries";
import { BuildStatus } from "../features/status/BuildStatus";
import { statusQueries } from "../features/status/statusQueries";

export const Route = createFileRoute("/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.query(authQueries.me()),
      context.queryClient.query({ ...statusQueries.current(), staleTime: "static" }),
    ]),
  component: Home,
});

function Home() {
  const { data: owner } = useSuspenseQuery(authQueries.me());
  return owner === null ? <Landing footer={<BuildStatus />} /> : <OwnerHome owner={owner} />;
}
