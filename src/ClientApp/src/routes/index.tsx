import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "../features/auth/Landing";
import { OwnerHome } from "../features/auth/OwnerHome";
import { authQueries } from "../features/auth/authQueries";
import { BuildStatus } from "../features/status/BuildStatus";
import { statusQueries } from "../features/status/statusQueries";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const [owner] = await Promise.all([
      context.queryClient.query(authQueries.me()),
      context.queryClient.query({ ...statusQueries.current(), staleTime: "static" }),
    ]);
    return { owner };
  },
  component: Home,
});

function Home() {
  const { owner } = Route.useLoaderData();
  return owner === null ? <Landing footer={<BuildStatus />} /> : <OwnerHome owner={owner} />;
}
