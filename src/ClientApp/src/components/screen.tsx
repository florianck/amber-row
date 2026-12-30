import type { ReactNode } from "react";
import { cn } from "./cn";
import { TopBar, type TopBarProps } from "./top-bar";

type ScreenProps = Omit<TopBarProps, "overHero"> & { children: ReactNode; endsWithBar?: boolean };

export function Screen({ children, endsWithBar = false, ...topBar }: ScreenProps) {
  return (
    <div className={cn("flex min-h-dvh flex-col", !endsWithBar && "pb-10")}>
      <TopBar {...topBar} />
      <div className={cn("px-5 pt-3", endsWithBar && "flex flex-1 flex-col")}>{children}</div>
    </div>
  );
}
