import type { ListedTasting } from "../../../apiClient/generated/data-contracts";
import { SectionHeading } from "../../../components/ornament";
import { TastingRow } from "./TastingRow";

interface TastingSectionProps {
  id: string;
  heading: string;
  tastings: ListedTasting[];
}

export function TastingSection({ id, heading, tastings }: TastingSectionProps) {
  return tastings.length === 0 ? null : (
    <section aria-labelledby={id} className="mt-3 not-first:mt-7">
      <SectionHeading id={id}>{heading}</SectionHeading>
      <ul className="mt-1.5">
        {tastings.map((tasting) => (
          <TastingRow key={tasting.id} tasting={tasting} />
        ))}
      </ul>
    </section>
  );
}
