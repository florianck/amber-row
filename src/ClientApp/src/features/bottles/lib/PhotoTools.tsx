import type { ReactNode } from "react";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { ReplacePhoto } from "./ReplacePhoto";

export type AutofillControl = ReactNode;

export function PhotoTools({ bottle, autofill }: { bottle: Bottle; autofill: AutofillControl }) {
  return (
    <>
      {autofill}
      <ReplacePhoto bottle={bottle} />
    </>
  );
}
