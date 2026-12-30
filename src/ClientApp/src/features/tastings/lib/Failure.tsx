import type { ReactNode } from "react";
import { FormProblem } from "../../../components/form";
import { takeMessage } from "./takeFocus";

export function Failure({ children }: { children: ReactNode }) {
  return (
    <div ref={takeMessage} tabIndex={-1} className="rounded-field outline-none focus-visible:shadow-focus">
      <FormProblem>{children}</FormProblem>
    </div>
  );
}
