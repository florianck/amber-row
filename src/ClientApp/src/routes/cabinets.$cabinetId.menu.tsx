import { createFileRoute } from "@tanstack/react-router";
import { MenuComingSoon } from "../features/cabinets/ComingSoon";

export const Route = createFileRoute("/cabinets/$cabinetId/menu")({
  component: MenuComingSoon,
});
