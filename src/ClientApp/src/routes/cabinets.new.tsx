import { createFileRoute } from "@tanstack/react-router";
import { AccountLink } from "../features/auth/AccountLink";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { authQueries } from "../features/auth/authQueries";
import { NewCabinetPage } from "../features/cabinets/NewCabinetPage";
import { cabinetQueries } from "../features/cabinets/cabinetQueries";

export const Route = createFileRoute("/cabinets/new")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context }) => {
    const [owner, cabinets] = await Promise.all([
      context.queryClient.query(authQueries.me()),
      context.queryClient.query(cabinetQueries.list()),
    ]);
    return { owner, occasion: cabinets.length === 0 ? ("first" as const) : ("another" as const) };
  },
  component: NewCabinet,
});

function NewCabinet() {
  const { owner, occasion } = Route.useLoaderData();
  return owner === null ? null : <NewCabinetPage occasion={occasion} account={<AccountLink owner={owner} />} />;
}
