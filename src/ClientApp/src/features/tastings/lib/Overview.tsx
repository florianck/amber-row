import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Introduction } from "./Introduction";
import { LineUp } from "./LineUp";
import { useArrival } from "./useArrival";

export function Overview({ tasting }: { tasting: Tasting }) {
  const arrival = useArrival(tasting.id);
  return (
    <div ref={arrival}>
      <Introduction tasting={tasting} />
      <LineUp drams={tasting.drams} swappableIn={tasting.completedAt === null ? tasting.id : undefined} />
    </div>
  );
}
