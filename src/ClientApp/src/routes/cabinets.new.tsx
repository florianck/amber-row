import { createFileRoute } from "@tanstack/react-router";
import { AccountLink } from "../features/auth/AccountLink";
import { onlyWhenSignedIn, ownerToShow } from "../features/auth/authGuards";
import { NewCabinetPage } from "../features/cabinets/NewCabinetPage";
import { loadCabinets } from "../features/cabinets/openCabinet";

export const Route = createFileRoute("/cabinets/new")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context }) => {
    const [owner, cabinets] = await Promise.all([ownerToShow(context.queryClient), loadCabinets(context.queryClient)]);
    return { owner, occasion: cabinets.length === 0 ? ("first" as const) : ("another" as const) };
  },
  component: NewCabinet,
});

function NewCabinet() {
  const { owner, occasion } = Route.useLoaderData();
  return <NewCabinetPage occasion={occasion} account={owner === null ? null : <AccountLink owner={owner} />} />;
}
