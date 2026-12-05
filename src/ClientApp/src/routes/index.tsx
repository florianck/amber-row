import { onlineManager } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Landing } from "../features/auth/Landing";
import { authQueries } from "../features/auth/authQueries";
import { cachedFirst } from "../state/cachedFirst";
import { cabinetToOpen } from "../state/lastOpenedCabinet";
import { BuildStatus } from "../features/status/BuildStatus";
import { statusQueries } from "../features/status/statusQueries";
import { loadCabinets } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    if (onlineManager.isOnline()) {
      const [owner] = await Promise.all([
        cachedFirst(context.queryClient, authQueries.me()),
        context.queryClient.query({ ...statusQueries.current(), staleTime: "static" }),
      ]);
      if (owner === null) {
        return;
      }
    }
    const cabinet = cabinetToOpen(await loadCabinets(context.queryClient));
    if (cabinet === undefined) {
      redirect({ to: "/cabinets/new", throw: true });
    } else {
      redirect({ to: "/cabinets/$cabinetId", params: { cabinetId: cabinet.id }, throw: true });
    }
  },
  component: () => <Landing footer={<BuildStatus />} />,
});
