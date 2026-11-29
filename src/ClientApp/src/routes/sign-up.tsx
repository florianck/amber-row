import { createFileRoute } from "@tanstack/react-router";
import { SignUpPage } from "../features/auth/SignUpPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/sign-up")({
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: SignUpPage,
});
