import { Outlet, createFileRoute } from "@tanstack/react-router";
import { AccountLink } from "../features/auth/AccountLink";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { authQueries } from "../features/auth/authQueries";
import { AddBottleButton } from "../features/bottles/AddBottleButton";
import { CabinetNotFound } from "../features/cabinets/CabinetNotFound";
import { CabinetShell } from "../features/cabinets/CabinetShell";
import { cabinetQueries } from "../features/cabinets/cabinetQueries";
import { openCabinet } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/cabinets/$cabinetId")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context, params }) => {
    const [owner] = await Promise.all([
      context.queryClient.query(authQueries.me()),
      openCabinet(context.queryClient, params.cabinetId),
      context.queryClient.query(cabinetQueries.list()),
    ]);
    return { owner };
  },
  notFoundComponent: CabinetNotFound,
  component: Cabinet,
});

function Cabinet() {
  const { owner } = Route.useLoaderData();
  const { cabinetId } = Route.useParams();
  return owner === null ? null : (
    <CabinetShell
      cabinetId={cabinetId}
      account={<AccountLink owner={owner} />}
      addBottle={<AddBottleButton cabinetId={cabinetId} />}
    >
      <Outlet />
    </CabinetShell>
  );
}
