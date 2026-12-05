import type { ReactNode } from "react";
import { TopBar } from "../../../components/top-bar";

export function FormHeader({ heading, subheading, close }: { heading: string; subheading: string; close: ReactNode }) {
  return <TopBar start={close} title={heading} subtitle={subheading} />;
}
