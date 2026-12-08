import { useTranslation } from "react-i18next";
import type { InvitationLookup } from "../../../apiClient/generated/data-contracts";

export function InvitedInto({ lookup }: { lookup: InvitationLookup }) {
  const { t } = useTranslation("auth");
  return lookup.sender === null
    ? t("join.invitedAnonymously", { name: lookup.cabinetName })
    : t("join.invited", { sender: lookup.sender, name: lookup.cabinetName });
}
