import { type ReactNode, useRef } from "react";

interface PhotoPickerProps {
  label: string;
  onPicked: (photos: File[]) => void;
  className: string;
  multiple?: boolean;
  disabled?: boolean;
  describedBy?: string | undefined;
  children: ReactNode;
}

export function PhotoPicker({
  label,
  onPicked,
  className,
  multiple = false,
  disabled = false,
  describedBy,
  children,
}: PhotoPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        aria-label={label}
        hidden
        onChange={(event) => {
          const photos = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = "";
          if (photos.length > 0) {
            onPicked(photos);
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
