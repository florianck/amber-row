import { createFileRoute } from "@tanstack/react-router";
import { onlyWhenSignedIn } from "../features/auth/authGuards";
import { AddBottleComingSoon } from "../features/cabinets/ComingSoon";

export const Route = createFileRoute("/bottles/new")({
  beforeLoad: ({ context }) => onlyWhenSignedIn(context.queryClient),
  component: AddBottleComingSoon,
});
