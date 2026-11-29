import type { ReactNode } from "react";
import { cn } from "./cn";

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("font-sc text-[12.5px] font-semibold uppercase tracking-sc text-amber", className)}>{children}</p>
  );
}

export function Ornament({ className }: { className?: string }) {
  return (
    <p aria-hidden="true" className={cn("text-center text-[11px] tracking-[0.5em] text-amber", className)}>
      ✦ ✦ ✦
    </p>
  );
}
