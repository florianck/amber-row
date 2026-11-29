import { useState } from "react";
import { cn } from "./cn";
import { Input, type InputProps } from "./input";

type PasswordInputProps = Omit<InputProps, "type"> & { revealLabel: string };

export function PasswordInput({ revealLabel, className, ...props }: PasswordInputProps) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="relative">
      <Input type={revealed ? "text" : "password"} className={cn("pr-14", className)} {...props} />
      <button
        type="button"
        aria-label={revealLabel}
        aria-pressed={revealed}
        onClick={() => {
          setRevealed((current) => !current);
        }}
        className="absolute inset-y-0 right-0 flex w-13 cursor-pointer items-center justify-center rounded-r-field text-muted hover:text-amber-hi"
      >
        <EyeIcon crossed={revealed} />
      </button>
    </div>
  );
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}
