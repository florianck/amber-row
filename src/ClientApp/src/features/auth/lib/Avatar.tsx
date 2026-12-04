import { cn } from "../../../components/cn";

export function Avatar({ username, large = false }: { username: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-brass bg-raised font-classic font-semibold text-amber-hi",
        large ? "size-16 text-[26px]" : "size-11 text-base",
      )}
    >
      {username.slice(0, 1).toLocaleUpperCase("de")}
    </span>
  );
}
