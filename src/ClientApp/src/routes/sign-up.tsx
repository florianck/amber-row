import { createFileRoute } from "@tanstack/react-router";
import { SignUpPage } from "../features/auth/SignUpPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/sign-up")({
  validateSearch: (search: Record<string, unknown>): { invitation?: string } =>
    typeof search["invitation"] === "string" && search["invitation"] !== "" ? { invitation: search["invitation"] } : {},
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: SignUp,
});

function SignUp() {
  const { invitation } = Route.useSearch();
  return <SignUpPage invitation={invitation} />;
}
