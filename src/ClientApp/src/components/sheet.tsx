import { Dialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { cn } from "./cn";

type WithClassName<Props> = Omit<Props, "className"> & { className?: string };

export const Sheet = Dialog.Root;

export type SheetActions = Dialog.Root.Actions;

export function SheetTrigger({ className, ...props }: WithClassName<Dialog.Trigger.Props>) {
  return <Dialog.Trigger data-slot="sheet-trigger" className={cn("cursor-pointer", className)} {...props} />;
}

export function SheetClose({ className, ...props }: WithClassName<Dialog.Close.Props>) {
  return <Dialog.Close data-slot="sheet-close" className={cn("cursor-pointer", className)} {...props} />;
}

interface SheetContentProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function SheetContent({ title, description, children }: SheetContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 bg-black/60" />
      <Dialog.Popup
        data-slot="sheet"
        className="fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] max-w-md overflow-y-auto overscroll-contain rounded-t-[26px] border-t border-brass bg-surface px-5 pt-2.5 pb-[max(2.125rem,calc(env(safe-area-inset-bottom)+1rem))] text-text"
      >
        <div aria-hidden="true" className="mx-auto mb-3.5 h-1.25 w-10 rounded-sm bg-line" />
        <Dialog.Title className="mb-1 font-display text-[21px] font-bold">{title}</Dialog.Title>
        <Dialog.Description className="mb-3.5 text-[13.5px] text-muted">{description}</Dialog.Description>
        {children}
      </Dialog.Popup>
    </Dialog.Portal>
  );
}
