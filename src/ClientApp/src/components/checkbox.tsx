import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { cn } from "./cn";

type CheckboxProps = Omit<CheckboxPrimitive.Root.Props, "className"> & { className?: string };

export function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "relative touch-target flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-brass bg-surface text-on-amber data-checked:border-transparent data-checked:bg-amber aria-invalid:border-danger",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator data-slot="checkbox-indicator">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
