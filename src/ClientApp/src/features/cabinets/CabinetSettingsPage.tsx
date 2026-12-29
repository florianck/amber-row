import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cabinetQueries } from "./cabinetQueries";
import { BackToCabinet, CabinetScreen } from "./lib/BackToCabinet";
import { CabinetDeletion } from "./lib/CabinetDeletion";
import { CabinetMembers } from "./lib/CabinetMembers";
import { CabinetRename } from "./lib/CabinetRename";

interface CabinetSettingsPageProps {
  cabinetId: string;
  bottleCount: number;
  invitations?: ReactNode;
}

export function CabinetSettingsPage({ cabinetId, bottleCount, invitations = null }: CabinetSettingsPageProps) {
  const { t } = useTranslation("cabinets");
  const { data: cabinet } = useSuspenseQuery(cabinetQueries.detail(cabinetId));
  const { data: members = [] } = useQuery(cabinetQueries.members(cabinetId));
  if (cabinet === null) {
    return null;
  }
  return (
    <CabinetScreen
      back={<BackToCabinet to="/cabinets/$cabinetId" params={{ cabinetId }} />}
      title={t("settings.heading", { name: cabinet.name })}
    >
      <CabinetRename cabinetId={cabinetId} name={cabinet.name} />
      <CabinetMembers cabinetId={cabinetId} name={cabinet.name} members={members} invitations={invitations} />
      <CabinetDeletion
        cabinetId={cabinetId}
        name={cabinet.name}
        bottleCount={bottleCount}
        others={members.filter((member) => !member.isYou)}
      />
    </CabinetScreen>
  );
}
