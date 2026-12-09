import type { ReactNode } from "react";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { BottlePhotos } from "./BottlePhotos";

export type AutofillControl = ReactNode;

export function PhotoTools({ bottle, autofill }: { bottle: Bottle; autofill: AutofillControl }) {
  return (
    <>
      {autofill}
      <BottlePhotos bottle={bottle} />
    </>
  );
}
