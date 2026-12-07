import { createFileRoute } from "@tanstack/react-router";
import { JoinPage } from "../features/auth/JoinPage";

export const Route = createFileRoute("/join")({
  validateSearch: (search: Record<string, unknown>): { invitation?: string } =>
    typeof search["invitation"] === "string" && search["invitation"] !== "" ? { invitation: search["invitation"] } : {},
  component: Join,
});

function Join() {
  const { invitation } = Route.useSearch();
  return <JoinPage invitation={invitation} />;
}
