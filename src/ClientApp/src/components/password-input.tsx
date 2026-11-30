import { Toggle } from "@base-ui/react/toggle";
import { useRef } from "react";
import { cn } from "./cn";
import { Input, type InputProps } from "./input";

type PasswordInputProps = Omit<InputProps, "type" | "ref"> & { revealLabel: string };

export function PasswordInput({ revealLabel, className, ...props }: PasswordInputProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <Input type="password" className={cn("pr-14", className)} {...props} ref={input} />
      <Toggle
        aria-label={revealLabel}
        onPressedChange={(revealed) => {
          input.current?.setAttribute("type", revealed ? "text" : "password");
        }}
        className="group absolute inset-y-0 right-0 flex w-13 cursor-pointer items-center justify-center rounded-r-field text-muted hover:text-amber-hi"
      >
        <EyeIcon />
      </Toggle>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 4l16 16" className="hidden group-data-pressed:inline" />
    </svg>
  );
}
