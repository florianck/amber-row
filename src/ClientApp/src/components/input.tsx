import { Input as InputPrimitive } from "@base-ui/react/input";
import type { KeyboardEvent } from "react";
import { cn } from "./cn";

export type InputProps = Omit<InputPrimitive.Props, "className"> & { className?: string };

const notTypedInto = new Set(["hidden", "checkbox", "radio", "file", "button", "submit", "reset", "image"]);

function isTypedInto(element: Element): boolean {
  if (element instanceof HTMLInputElement) {
    return !element.disabled && !notTypedInto.has(element.type);
  }
  return (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && !element.disabled;
}

function focusNextFieldOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  const field = event.currentTarget;
  if (event.key !== "Enter" || event.nativeEvent.isComposing || field.getAttribute("enterkeyhint") !== "next") {
    return;
  }
  const controls = [...(field.form?.elements ?? [])].filter((control) => isTypedInto(control));
  const next = controls[controls.indexOf(field) + 1];
  if (next instanceof HTMLElement) {
    event.preventDefault();
    next.focus();
  }
}

export function Input({ className, onKeyDown, ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(
        "h-13 w-full min-w-0 rounded-field border border-line bg-surface px-4 text-base text-text outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-amber focus:shadow-focus data-disabled:opacity-50 aria-invalid:border-danger",
        className,
      )}
      onKeyDown={(event) => {
        focusNextFieldOnEnter(event);
        onKeyDown?.(event);
      }}
      {...props}
    />
  );
}
