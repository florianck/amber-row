import { Field as FieldPrimitive } from "@base-ui/react/field";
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
