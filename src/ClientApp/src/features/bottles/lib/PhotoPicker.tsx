import { type ReactNode, useRef } from "react";

interface PhotoPickerProps {
  label: string;
  onPicked: (photo: File) => void;
  className: string;
  disabled?: boolean;
  describedBy?: string | undefined;
  children: ReactNode;
}

export function PhotoPicker({ label, onPicked, className, disabled = false, describedBy, children }: PhotoPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={label}
        hidden
        onChange={(event) => {
          const [photo] = event.currentTarget.files ?? [];
          event.currentTarget.value = "";
          if (photo !== undefined) {
            onPicked(photo);
          }
        }}
      />
      <button
        type="button"
        aria-disabled={disabled}
        aria-describedby={describedBy}
        className={className}
        onClick={() => {
          if (!disabled) {
            input.current?.click();
          }
        }}
      >
        {children}
      </button>
    </>
  );
}
