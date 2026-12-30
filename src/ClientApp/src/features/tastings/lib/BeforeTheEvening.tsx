import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Preparation } from "./Preparation";
import { StartTasting } from "./StartTasting";

export function BeforeTheEvening({ tasting }: { tasting: Tasting }) {
  return (
    <>
      {tasting.completedAt === null ? <StartTasting tastingId={tasting.id} count={tasting.drams.length} /> : null}
      <Preparation tasters={tasting.tasters} />
    </>
  );
}
