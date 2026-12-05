import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "./cn";

type SwitchProps = Omit<SwitchPrimitive.Root.Props, "className"> & { className?: string };

export function Switch({ className, ...props }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative touch-target inline-flex h-7 w-11.5 flex-none cursor-pointer rounded-full bg-raised p-0.75 transition-colors focus-visible:shadow-focus data-checked:bg-amber",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="size-5.5 rounded-full bg-muted transition-transform data-checked:translate-x-4.5 data-checked:bg-on-amber"
      />
    </SwitchPrimitive.Root>
  );
}
