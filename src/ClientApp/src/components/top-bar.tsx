import type { ReactNode } from "react";
import { cn } from "./cn";

interface TopBarProps {
  start: ReactNode;
  end?: ReactNode;
  overHero?: boolean;
  children?: ReactNode;
}

export function TopBar({ start, end, overHero = false, children }: TopBarProps) {
  return (
    <header
      data-slot="top-bar"
      data-over-hero={overHero ? "" : undefined}
      className={cn(
        "sticky top-(--top-chrome) z-10 grid h-14 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 px-4.5",
        overHero && "-mb-14",
      )}
    >
      {start}
      <div data-slot="top-bar-title" className="min-w-0 text-center">
        {children}
      </div>
      {end ?? <span />}
    </header>
  );
}
