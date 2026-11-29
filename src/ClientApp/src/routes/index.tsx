import { createFileRoute } from "@tanstack/react-router";
import { BuildStatus } from "../features/status/BuildStatus";
import { statusQueries } from "../features/status/statusQueries";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.query({ ...statusQueries.current(), staleTime: "static" }),
  component: BuildStatus,
});
