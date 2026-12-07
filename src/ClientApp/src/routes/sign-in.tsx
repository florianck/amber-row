import { createFileRoute } from "@tanstack/react-router";
import { SignInPage } from "../features/auth/SignInPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search: Record<string, unknown>): { invitation?: string } =>
    typeof search["invitation"] === "string" && search["invitation"] !== "" ? { invitation: search["invitation"] } : {},
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: SignIn,
});

function SignIn() {
  const { invitation } = Route.useSearch();
  return <SignInPage invitation={invitation} />;
}
