import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Preparation } from "./Preparation";
import { StartTasting } from "./StartTasting";

export function BeforeTheEvening({ tasting }: { tasting: Tasting }) {
  return (
    <>
      <StartTasting tastingId={tasting.id} count={tasting.drams.length} />
      <Preparation tasters={tasting.tasters} />
    </>
  );
}
