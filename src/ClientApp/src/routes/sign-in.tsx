import { createFileRoute } from "@tanstack/react-router";
import { invitationSearch } from "../features/auth/invitationSearch";
import { SignInPage } from "../features/auth/SignInPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/sign-in")({
  validateSearch: invitationSearch,
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: SignIn,
});

function SignIn() {
  const { invitation } = Route.useSearch();
  return <SignInPage invitation={invitation} />;
}
