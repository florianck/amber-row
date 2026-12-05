import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "./cn";

export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-pill border font-sans font-semibold transition-[background-color,box-shadow,opacity,scale] duration-250 ease-settle active:duration-0 motion-reduce:transition-none motion-safe:active:not-data-disabled:not-aria-disabled:scale-96 data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "border-transparent bg-linear-to-b from-amber-hi to-amber text-on-amber shadow-glow",
        ghost: "border-brass bg-transparent text-amber-hi hover:bg-amber/10",
        secondary: "border-line bg-surface text-text hover:bg-raised active:bg-raised",
        danger: "border-danger/40 bg-transparent text-danger hover:bg-danger/10",
        overlay: "border-transparent bg-black/45 text-text",
        link: "h-auto border-transparent bg-transparent px-0 font-semibold text-amber-hi underline-offset-4 hover:underline",
      },
      size: {
        default: "h-13 px-6 text-[15.5px]",
        sm: "h-11 px-4 text-sm",
        icon: "size-11 rounded-full text-[17px]",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

type ButtonProps = Omit<ButtonPrimitive.Props, "className"> &
  VariantProps<typeof buttonVariants> & { className?: string };

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
