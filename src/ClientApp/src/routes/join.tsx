import { createFileRoute } from "@tanstack/react-router";
import { invitationSearch } from "../features/auth/invitationSearch";
import { JoinPage } from "../features/auth/JoinPage";

export const Route = createFileRoute("/join")({
  validateSearch: invitationSearch,
  component: Join,
});

function Join() {
  const { invitation } = Route.useSearch();
  return <JoinPage invitation={invitation} />;
}
