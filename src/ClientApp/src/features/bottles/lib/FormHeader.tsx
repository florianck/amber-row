import type { ReactNode } from "react";

export function FormHeader({ heading, subheading, close }: { heading: string; subheading: string; close: ReactNode }) {
  return (
    <header className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 px-5 pt-3">
      {close}
      <div className="min-w-0 text-center">
        <h1 className="font-display text-xl font-bold">{heading}</h1>
        <p className="truncate text-[13px] text-muted">{subheading}</p>
      </div>
    </header>
  );
}
