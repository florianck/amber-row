import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../../components/icon-link";
import { Screen } from "../../../components/screen";

type Destination = { to: "/" } | { to: "/cabinets/$cabinetId"; params: { cabinetId: string } };

export function BackToCabinet(destination: Destination) {
  const { t } = useTranslation("cabinets");
  return <IconLink render={<Link {...destination} aria-label={t("back")} />}>‹</IconLink>;
}

interface CabinetScreenProps {
  back: ReactNode;
  end?: ReactNode;
  title?: string;
  children: ReactNode;
}

export function CabinetScreen({ back, ...screen }: CabinetScreenProps) {
  return <Screen start={back} {...screen} />;
}
