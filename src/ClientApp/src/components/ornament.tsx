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

export function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="flex items-center gap-3 font-sc text-[13px] font-semibold uppercase tracking-sc text-amber before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:via-brass before:to-transparent after:h-px after:flex-1 after:bg-linear-to-r after:from-transparent after:via-brass after:to-transparent"
    >
      {children}
    </h2>
  );
}
