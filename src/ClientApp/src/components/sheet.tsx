import { Drawer } from "@base-ui/react/drawer";
import type { ReactNode } from "react";
import { cn } from "./cn";

export const Sheet = Drawer.Root;

export const SheetTrigger = Drawer.Trigger;

export const SheetClose = Drawer.Close;

interface SheetContentProps {
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}

export function SheetContent({ title, description, children, className }: SheetContentProps) {
  return (
    <Drawer.Portal>
      <Drawer.Backdrop className="fixed inset-0 min-h-dvh bg-black/60 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <Drawer.Viewport className="fixed inset-0 flex items-end justify-center">
        <Drawer.Popup
          data-slot="sheet"
          className={cn(
            "max-h-[85dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[26px] border-t border-brass bg-surface px-5 pt-2.5 pb-[calc(2.125rem+env(safe-area-inset-bottom,0px))] text-text outline-none [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)]",
            className,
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
