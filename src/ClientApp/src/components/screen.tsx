import type { ReactNode } from "react";
import { TopBar, type TopBarProps } from "./top-bar";

export function Screen({ children, ...topBar }: Omit<TopBarProps, "overHero"> & { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col pb-10">
      <TopBar {...topBar} />
      <div className="px-5 pt-3">{children}</div>
    </div>
  );
}
