import { createFileRoute } from "@tanstack/react-router";
import { EmptyCabinet } from "../features/cabinets/EmptyCabinet";

export const Route = createFileRoute("/cabinets/$cabinetId/")({
  component: EmptyCabinet,
});
