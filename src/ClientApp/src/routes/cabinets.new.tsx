import { createFileRoute } from "@tanstack/react-router";
import { AccountLink } from "../features/auth/AccountLink";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { authQueries } from "../features/auth/authQueries";
import { FirstCabinetPage } from "../features/cabinets/FirstCabinetPage";

export const Route = createFileRoute("/cabinets/new")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context }) => ({ owner: await context.queryClient.query(authQueries.me()) }),
  component: NewCabinet,
});

function NewCabinet() {
  const { owner } = Route.useLoaderData();
  return owner === null ? null : <FirstCabinetPage account={<AccountLink owner={owner} />} />;
}
