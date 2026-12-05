import type { ReactNode } from "react";
import { TopBar } from "../../../components/top-bar";

export function FormHeader({ heading, subheading, close }: { heading: string; subheading: string; close: ReactNode }) {
  return (
    <TopBar start={close}>
      <h1 className="font-display text-xl/tight font-bold">{heading}</h1>
      <p className="truncate text-[13px] text-muted">{subheading}</p>
    </TopBar>
  );
}
