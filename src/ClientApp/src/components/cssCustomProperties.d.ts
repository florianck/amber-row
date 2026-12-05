import type { CSSProperties } from "react";

declare module "react" {
  interface CSSProperties {
    "--autofill-order"?: number;
    "--autofill-stage"?: number;
    "--autofill-stage-length"?: string;
  }
}
