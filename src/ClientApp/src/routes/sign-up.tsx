import { createFileRoute } from "@tanstack/react-router";
import { invitationSearch } from "../features/auth/invitationSearch";
import { SignUpPage } from "../features/auth/SignUpPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/sign-up")({
  validateSearch: invitationSearch,
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: SignUp,
});

function SignUp() {
  const { invitation } = Route.useSearch();
  return <SignUpPage invitation={invitation} />;
}
