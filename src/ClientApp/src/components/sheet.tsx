import { Drawer } from "@base-ui/react/drawer";
import type { ReactNode } from "react";
import { buttonVariants } from "./button";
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

function SheetFrame({
  className,
  finalFocus,
  children,
}: {
  className: string;
  finalFocus?: Drawer.Popup.Props["finalFocus"];
  children: ReactNode;
}) {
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
            "max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md rounded-t-[26px] border-t border-brass bg-surface pt-2.5 [--sheet-bottom:max(2.125rem,calc(env(safe-area-inset-bottom)+1rem))] text-text outline-none [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*250ms)] data-swiping:select-none",
            className,
            motion,
          )}
        >
          <div aria-hidden="true" className="mx-auto mb-3.5 h-1.25 w-10 shrink-0 rounded-sm bg-line" />
          {children}
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  );
}

const titleLook = "font-display text-[21px] font-bold";
const descriptionLook = "text-[13.5px] text-muted";

export function SheetContent({ title, description, children, finalFocus }: SheetContentProps) {
  return (
    <SheetFrame finalFocus={finalFocus} className="overflow-y-auto overscroll-contain px-5 pb-(--sheet-bottom)">
      <Drawer.Content>
        <Drawer.Title className={cn("mb-1", titleLook)}>{title}</Drawer.Title>
        <Drawer.Description className={cn("mb-3.5", descriptionLook)}>{description}</Drawer.Description>
        {children}
      </Drawer.Content>
    </SheetFrame>
  );
}

interface ReadingSheetContentProps {
  title: string;
  description: ReactNode;
  closeLabel: string;
  children: ReactNode;
}

export function ReadingSheetContent({ title, description, closeLabel, children }: ReadingSheetContentProps) {
  return (
    <SheetFrame className="flex flex-col">
      <Drawer.Content className="flex min-h-0 flex-col">
        <div className="flex items-start gap-3 border-b border-line px-5 pb-3.5">
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <Drawer.Title className={titleLook}>{title}</Drawer.Title>
            <Drawer.Description render={<div />} className={cn("mt-0.5", descriptionLook)}>
              {description}
            </Drawer.Description>
          </div>
          <SheetClose
            aria-label={closeLabel}
            className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "focus-visible:shadow-focus")}
          >
            <span aria-hidden="true">✕</span>
          </SheetClose>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-(--sheet-bottom)">{children}</div>
      </Drawer.Content>
    </SheetFrame>
  );
}
