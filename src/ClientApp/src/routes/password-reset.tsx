import { createFileRoute } from "@tanstack/react-router";
import { PasswordResetPage } from "../features/auth/PasswordResetPage";
import { onlyWhenSignedOut } from "../features/auth/authGuards";

export const Route = createFileRoute("/password-reset")({
  beforeLoad: ({ context }) => onlyWhenSignedOut(context.queryClient),
  component: PasswordResetPage,
});
