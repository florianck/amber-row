import { Field as FieldPrimitive } from "@base-ui/react/field";
import { Fieldset as FieldsetPrimitive } from "@base-ui/react/fieldset";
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

export function Fieldset({ className, ...props }: WithClassName<FieldsetPrimitive.Root.Props>) {
  return <FieldsetPrimitive.Root data-slot="fieldset" className={cn("min-w-0", className)} {...props} />;
}

export type FieldMark = "awaiting" | "suggested" | "added" | "unknown";

export interface FieldMarkProps {
  kind: FieldMark;
  label: string;
  order: number;
}

export const markedFieldStyle = (mark: FieldMarkProps | undefined) =>
  mark === undefined ? undefined : { "--autofill-order": mark.order };

const revealed =
  "group-data-[mark=added]:motion-safe:animate-autofill-ink group-data-[mark=suggested]:motion-safe:animate-autofill-ink autofill-delay-by-order";

export const markedControl = `group-data-[mark=awaiting]:border-amber/30 group-data-[mark=awaiting]:text-transparent group-data-[mark=awaiting]:placeholder:text-transparent group-data-[mark=added]:border-dashed group-data-[mark=added]:border-amber group-data-[mark=suggested]:border-amber/40 group-data-[mark=suggested]:bg-amber/10 ${revealed}`;

export function MarkBadge({ mark, ...badge }: { mark: FieldMarkProps; id?: string }) {
  if (mark.kind === "awaiting") {
    return (
      <span {...badge} className="relative h-4 w-16 overflow-hidden rounded-pill bg-raised">
        <span className="sr-only">{mark.label}</span>
        <span
          aria-hidden="true"
          className="absolute inset-0 autofill-light-band autofill-delay-by-order motion-safe:animate-autofill-shimmer"
        />
      </span>
    );
  }
  return (
    <span
      {...badge}
      data-mark={mark.kind}
      className="min-w-0 rounded-pill bg-raised px-2 py-px text-[10.5px]/[1.5] font-bold text-muted autofill-delay-by-order motion-safe:animate-autofill-badge data-[mark=added]:bg-amber data-[mark=added]:text-on-amber data-[mark=suggested]:bg-amber/20 data-[mark=suggested]:text-amber-hi"
    >
      {mark.label}
    </span>
  );
}

export function MarkedControl({ lines = 1, children }: { lines?: 1 | 2; children: ReactNode }) {
  return (
    <div className="relative min-w-0">
      {children}
      <MarkedOverlay lines={lines} />
    </div>
  );
}

export function MarkedOverlay({ lines = 1 }: { lines?: 1 | 2 }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-field autofill-delay-by-order group-data-[mark=added]:motion-safe:animate-autofill-settle group-data-[mark=suggested]:motion-safe:animate-autofill-settle"
    >
      <span className="absolute inset-0 overflow-hidden rounded-field">
        <span className="absolute inset-0 hidden autofill-light-band autofill-delay-by-order group-data-[mark=added]:block group-data-[mark=suggested]:block motion-safe:group-data-[mark=added]:animate-autofill-sweep motion-safe:group-data-[mark=suggested]:animate-autofill-sweep group-data-[mark=added]:opacity-0 group-data-[mark=suggested]:opacity-0" />
        <span className="absolute inset-0 hidden autofill-light-band autofill-delay-by-order group-data-[mark=awaiting]:block motion-safe:animate-autofill-shimmer" />
        <span
          data-lines={lines}
          className="absolute top-1/2 left-4 hidden w-[42%] -translate-y-1/2 flex-col gap-2 group-data-[mark=awaiting]:flex data-[lines=2]:top-4 data-[lines=2]:translate-y-0"
        >
          <span className="h-2 rounded-pill bg-amber/12" />
          {lines === 2 ? <span className="h-2 w-[70%] rounded-pill bg-amber/8" /> : null}
        </span>
      </span>
    </span>
  );
}
