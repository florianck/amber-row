import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { BeforeTheEvening } from "./BeforeTheEvening";
import { ChangeLineUpLink } from "./ChangeLineUpLink";
import { Overview } from "./Overview";

export function Planned({ tasting }: { tasting: Tasting }) {
  return (
    <>
      <Overview tasting={tasting} />
      <BeforeTheEvening tasting={tasting} />
      <ChangeLineUpLink tastingId={tasting.id} />
    </>
  );
}
