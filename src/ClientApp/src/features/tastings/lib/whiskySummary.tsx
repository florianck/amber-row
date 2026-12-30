import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { Photo } from "../../../components/photo";
import type { useWhiskyFacts } from "./useWhiskyFacts";

export function whiskySummary(whisky: ListedBottle, offMenuLabel: string, factsOf: ReturnType<typeof useWhiskyFacts>) {
  const facts = factsOf(whisky);
  return (
    <>
      <span
        aria-hidden="true"
        className="flex h-12 w-9 flex-none items-end justify-center overflow-hidden rounded-lg bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)]"
      >
        {whisky.photoUrl === null ? (
          <BottleGlyph height={42} />
        ) : (
          <Photo src={whisky.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
        )}
      </span>
      <span className="min-w-0 flex-1 wrap-break-word">
        <span className="block text-[15.5px]/snug font-semibold">{whisky.name}</span>{" "}
        {facts === undefined ? null : <span className="block text-[12.5px] text-muted">{facts}</span>}{" "}
        {whisky.offMenu ? <span className="block text-[12.5px] text-muted">{offMenuLabel}</span> : null}
      </span>
    </>
  );
}
