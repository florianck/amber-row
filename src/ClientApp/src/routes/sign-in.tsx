import { createFileRoute } from "@tanstack/react-router";
import { SignInPage } from "../features/auth/SignInPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/sign-in")({
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: SignInPage,
});
