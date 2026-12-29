import type { ListedDram } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { Photo } from "../../../components/photo";

export function Thumbnails({ drams }: { drams: ListedDram[] }) {
  return (
    <span aria-hidden="true" className="flex w-24 flex-none">
      {drams.map((dram, index) => (
        <span
          key={index}
          data-testid="thumbnail"
          className="flex h-13 w-9 flex-none items-end justify-center overflow-hidden rounded-lg border border-line bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)] not-first:-ml-6"
        >
          {dram.photoUrl === null ? (
            <BottleGlyph height={44} />
          ) : (
            <Photo key={dram.photoUrl} src={dram.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
          )}
        </span>
      ))}
    </span>
  );
}
