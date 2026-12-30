import type { ReactNode } from "react";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { dramTone, toneClasses } from "../dramTone";
import { keepScreenAwake } from "../wakeLock";

export function GuideScreen({ dram, children }: { dram: Dram; children: ReactNode }) {
  return (
    <div
      ref={keepScreenAwake}
      data-slot="guide"
      className={`relative isolate flex min-h-dvh flex-col transition-[--tone] duration-600 ease-settle motion-reduce:transition-none ${toneClasses[dramTone(dram)]}`}
    >
      {children}
    </div>
  );
}
