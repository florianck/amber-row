import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ReactNode } from "react";
import { cn } from "./cn";

type WithClassName<Props> = Omit<Props, "className"> & { className?: string };

export function Field({ className, ...props }: WithClassName<FieldPrimitive.Root.Props>) {
  return <FieldPrimitive.Root data-slot="field" className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function FieldLabel({ className, ...props }: WithClassName<FieldPrimitive.Label.Props>) {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={cn("text-[12.5px] font-medium text-muted", className)}
      {...props}
    />
  );
}

export function FieldDescription({ className, ...props }: WithClassName<FieldPrimitive.Description.Props>) {
  return (
    <FieldPrimitive.Description
      data-slot="field-description"
      className={cn("text-[12.5px] text-muted", className)}
      {...props}
    />
  );
}

const rowColumns = { 2: "grid-cols-2", 3: "grid-cols-3" } as const;

const fieldsOnSharedTracks =
  "*:data-[slot=field]:row-span-5 *:data-[slot=field]:grid *:data-[slot=field]:grid-rows-subgrid *:data-[slot=field]:gap-0 [&>[data-slot=field]>*+*]:mt-1.5 [&>[data-slot=field]>:first-child]:self-end";

export function FieldRow({ columns, children }: { columns: keyof typeof rowColumns; children: ReactNode }) {
  return (
    <div data-slot="field-row" className={cn("grid gap-x-2.5", rowColumns[columns], fieldsOnSharedTracks)}>
      {children}
    </div>
  );
}

export function FieldError({ className, ...props }: WithClassName<FieldPrimitive.Error.Props>) {
  return (
    <FieldPrimitive.Error
      data-slot="field-error"
      match
      className={cn("text-[12.5px] font-medium text-danger", className)}
      {...props}
    />
  );
}
