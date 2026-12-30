import { Drawer } from "@base-ui/react/drawer";
import type { ReactNode } from "react";
import { cn } from "./cn";

type WithClassName<Props> = Omit<Props, "className"> & { className?: string };

export const Sheet = Drawer.Root;

export const createSheetHandle = Drawer.createHandle;

export type SheetActions = Drawer.Root.Actions;

export function SheetTrigger({ className, ...props }: WithClassName<Drawer.Trigger.Props>) {
  return <Drawer.Trigger data-slot="sheet-trigger" className={cn("cursor-pointer", className)} {...props} />;
}

export function SheetClose({ className, ...props }: WithClassName<Drawer.Close.Props>) {
  return <Drawer.Close data-slot="sheet-close" className={cn("cursor-pointer", className)} {...props} />;
}

interface SheetContentProps {
  title: string;
  description: string;
  children: ReactNode;
  finalFocus?: Drawer.Popup.Props["finalFocus"];
}

const motion = "duration-300 ease-sheet data-swiping:duration-0 motion-reduce:transition-none";

export function SheetContent({ title, description, children, finalFocus }: SheetContentProps) {
  return (
    <Drawer.Portal>
      <Drawer.Backdrop
        className={cn(
          "fixed inset-0 z-10 min-h-dvh bg-black opacity-[calc(0.6*(1-var(--drawer-swipe-progress)))] transition-opacity data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-250",
          motion,
        )}
      />
      <Drawer.Viewport className="fixed inset-0 z-10 flex items-end justify-center">
        <Drawer.Popup
          data-slot="sheet"
          finalFocus={finalFocus}
          className={cn(
            "max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[26px] border-t border-brass bg-surface px-5 pt-2.5 pb-(--sheet-bottom) [--sheet-bottom:max(2.125rem,calc(env(safe-area-inset-bottom)+1rem))] text-text outline-none [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*250ms)] data-swiping:select-none",
            motion,
          )}
        >
          <div aria-hidden="true" className="mx-auto mb-3.5 h-1.25 w-10 rounded-sm bg-line" />
          <Drawer.Content>
            <Drawer.Title className="mb-1 font-display text-[21px] font-bold">{title}</Drawer.Title>
            <Drawer.Description className="mb-3.5 text-[13.5px] text-muted">{description}</Drawer.Description>
            {children}
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  );
}
