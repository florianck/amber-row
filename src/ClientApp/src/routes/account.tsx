import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "../features/auth/AccountPage";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { authQueries } from "../features/auth/authQueries";

export const Route = createFileRoute("/account")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  loader: async ({ context }) => {
    const [owner] = await Promise.all([
      context.queryClient.query(authQueries.me()),
      context.queryClient.query(authQueries.invitations()),
      context.queryClient.query(authQueries.receivedInvitations()),
    ]);
    return { owner };
  },
  component: Account,
});

function Account() {
  const { owner } = Route.useLoaderData();
  return owner === null ? null : <AccountPage owner={owner} />;
}
