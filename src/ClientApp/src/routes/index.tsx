import { onlineManager } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Landing } from "../features/auth/Landing";
import { authQueries } from "../features/auth/authQueries";
import { cabinetQueries } from "../features/cabinets/cabinetQueries";
import { cabinetToOpen } from "../features/cabinets/lastOpenedCabinet";
import { BuildStatus } from "../features/status/BuildStatus";
import { statusQueries } from "../features/status/statusQueries";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    if (onlineManager.isOnline()) {
      const [owner] = await Promise.all([
        context.queryClient.query(authQueries.me()),
        context.queryClient.query({ ...statusQueries.current(), staleTime: "static" }),
      ]);
      if (owner === null) {
        return;
      }
    }
    const cabinet = cabinetToOpen(await context.queryClient.query(cabinetQueries.list()));
    if (cabinet === undefined) {
      redirect({ to: "/cabinets/new", throw: true });
    } else {
      redirect({ to: "/cabinets/$cabinetId", params: { cabinetId: cabinet.id }, throw: true });
    }
  },
  component: () => <Landing footer={<BuildStatus />} />,
});
