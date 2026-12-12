import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Member } from "../../../apiClient/generated/data-contracts";
import { type Connection, useConnection } from "../../../components/connection";
import { MembershipEnding } from "./MembershipEnding";

const namesInGerman = new Intl.ListFormat("de", { type: "conjunction" });

export function namesOf(members: Member[]): string {
  return namesInGerman.format(members.map((member) => member.username));
}

interface CabinetMembersProps {
  cabinetId: string;
  name: string;
  members: Member[];
  invitations: ReactNode;
}

export function CabinetMembers({ cabinetId, name, members, invitations }: CabinetMembersProps) {
  const { t } = useTranslation("cabinets");
  const connection = useConnection();
  const others = members.filter((member) => !member.isYou);
  return (
    <section aria-labelledby="members-heading" className="mt-10">
      <h2 id="members-heading" className="font-sc text-xs font-semibold tracking-[0.24em] text-amber uppercase">
        {t("settings.members.heading")}
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-2">
        {members.map((member) => (
          <li key={member.ownerId} className="flex min-h-15 items-center gap-3.5 rounded-field bg-raised p-3.5">
            <b translate="no" className="min-w-0 flex-1 truncate text-[15.5px] font-semibold">
              {member.username}
            </b>
            {member.isYou ? (
              <span className="rounded-pill border border-brass px-2.5 py-0.5 text-xs text-amber-hi">
                {" "}
                {t("settings.members.you")}
              </span>
            ) : (
              <MembershipEnding
                cabinetId={cabinetId}
                member={member}
                connection={connection}
                trigger={t("settings.members.remove.open")}
                triggerLabel={t("settings.members.remove.label", { username: member.username })}
                title={t("settings.members.remove.title", { username: member.username })}
                description={t("settings.members.remove.description", { username: member.username, name })}
                confirm={t("settings.members.remove.confirm")}
              />
            )}
          </li>
        ))}
      </ul>
      {invitations}
      <Leaving cabinetId={cabinetId} name={name} members={members} others={others} connection={connection} />
      {connection.hint}
    </section>
  );
}

interface LeavingProps {
  cabinetId: string;
  name: string;
  members: Member[];
  others: Member[];
  connection: Connection;
}

function Leaving({ cabinetId, name, members, others, connection }: LeavingProps) {
  const { t } = useTranslation("cabinets");
  const you = members.find((member) => member.isYou);
  if (you === undefined || others.length === 0) {
    return null;
  }
  return (
    <MembershipEnding
      cabinetId={cabinetId}
      member={you}
      connection={connection}
      trigger={t("settings.members.leave.open")}
      title={t("settings.members.leave.title")}
      description={t("settings.members.leave.description", { name, others: namesOf(others) })}
      confirm={t("settings.members.leave.confirm")}
      wide
    />
  );
}
