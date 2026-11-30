import type { ReactNode } from "react";

export const closeLinkClass =
  "flex size-10 items-center justify-center rounded-full border border-line bg-surface text-[17px] focus-visible:shadow-focus";

export function FormHeader({ heading, subheading, close }: { heading: string; subheading: string; close: ReactNode }) {
  return (
    <header className="grid grid-cols-[40px_1fr_40px] items-center gap-2 px-5 pt-3">
      {close}
      <div className="min-w-0 text-center">
        <h1 className="font-display text-xl font-bold">{heading}</h1>
        <p className="truncate text-[13px] text-muted">{subheading}</p>
      </div>
    </header>
  );
}
