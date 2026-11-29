import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        "bg",
        "surface",
        "raised",
        "line",
        "text",
        "muted",
        "faint",
        "amber",
        "amber-hi",
        "brass",
        "danger",
        "ok",
        "on-amber",
        "glow",
      ],
      font: ["display", "classic", "sc", "sans"],
      radius: ["field", "card", "pill"],
      shadow: ["glow", "focus"],
      tracking: ["sc"],
    },
  },
});

export function cn(...classes: ClassValue[]): string {
  return merge(clsx(classes));
}
