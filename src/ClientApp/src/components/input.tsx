import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "./cn";

export type InputProps = Omit<InputPrimitive.Props, "className"> & { className?: string };

export function Input({ className, ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(
        "w-full min-w-0 rounded-field border border-line bg-surface px-4 py-3.5 text-base text-text outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-amber focus:shadow-focus data-disabled:opacity-50 aria-invalid:border-danger",
        className,
      )}
      {...props}
    />
  );
}
