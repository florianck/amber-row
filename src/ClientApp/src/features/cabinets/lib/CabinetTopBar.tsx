import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { TopBar } from "../../../components/top-bar";

type Destination = { to: "/" } | { to: "/cabinets/$cabinetId"; params: { cabinetId: string } };

function BackToCabinet(destination: Destination) {
  const { t } = useTranslation("cabinets");
  return (
    <Link
      {...destination}
      aria-label={t("back")}
      className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "text-xl focus-visible:shadow-focus")}
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}

interface CabinetTopBarProps {
  back: Destination | null;
  end?: ReactNode;
  children?: ReactNode;
}

export function CabinetTopBar({ back, end, children }: CabinetTopBarProps) {
  return (
    <TopBar start={back === null ? <span /> : <BackToCabinet {...back} />} end={end}>
      {children}
    </TopBar>
  );
}
