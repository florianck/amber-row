import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TopBarProps {
  start: ReactNode;
  end?: ReactNode;
  title?: string;
  subtitle?: string;
  overHero?: boolean;
}

interface TitleProps {
  title: string | undefined;
  subtitle: string | undefined;
  overHero: boolean;
}

function Title({ title, subtitle, overHero }: TitleProps) {
  if (title === undefined) {
    return null;
  }
  return overHero ? (
    <p aria-hidden="true" className="truncate font-display text-[17px] font-bold">
      {title}
    </p>
  ) : (
    <>
      <h1 className="truncate font-display text-lg/tight font-bold">{title}</h1>
      {subtitle === undefined ? null : <p className="truncate text-[13px] text-muted">{subtitle}</p>}
    </>
  );
}

export function TopBar({ start, end, title, subtitle, overHero = false }: TopBarProps) {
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
        <Title title={title} subtitle={subtitle} overHero={overHero} />
      </div>
      {end ?? <span />}
    </header>
  );
}
