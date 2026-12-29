import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Member } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import type { Connection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "../../../components/sheet";
import { cabinetMutations } from "../cabinetMutations";
import { problemMessage } from "./messages";

interface MembershipEndingProps {
  cabinetId: string;
  member: Member;
  connection: Connection;
  trigger: string;
  triggerLabel?: string;
  title: string;
  description: string;
  confirm: string;
  wide?: boolean;
}

export function MembershipEnding({ cabinetId, member, connection, wide = false, ...texts }: MembershipEndingProps) {
  const { t } = useTranslation("cabinets");
  const navigate = useNavigate();
  const ending = useMutation(cabinetMutations.endMembership(useQueryClient()));
  const end = () => {
    // Leaving unmounts the page once the list no longer holds the Cabinet, and Query then drops mutate's own callbacks.
    void ending.mutateAsync({ cabinetId, member }).then(
      () => (member.isYou ? navigate({ to: "/" }) : null),
      () => null,
    );
  };
  const busy = ending.isPending || (member.isYou && ending.isSuccess);
  return (
    <Sheet>
      <SheetTrigger
        disabled={connection.offline}
        aria-label={texts.triggerLabel}
        aria-describedby={connection.describedBy}
        render={
          <Button
            type="button"
            variant="danger"
            size="sm"
            className={wide ? "mt-5 w-full" : ""}
            focusableWhenDisabled
          />
        }
      >
        {texts.trigger}
      </SheetTrigger>
      <SheetContent title={texts.title} description={texts.description}>
        {ending.isError ? <FormProblem>{t(problemMessage(ending.error))}</FormProblem> : null}
        <Confirmation busy={busy} confirm={texts.confirm} onConfirm={end} />
      </SheetContent>
    </Sheet>
  );
}

interface ConfirmationProps {
  busy: boolean;
  confirm: string;
  onConfirm: () => void;
}

function Confirmation({ busy, confirm, onConfirm }: ConfirmationProps) {
  const { t } = useTranslation("cabinets");
  return (
    <div className="mt-3 grid gap-2.5">
      <Button
        type="button"
        variant="danger"
        className="w-full bg-danger text-bg hover:bg-danger/90"
        disabled={busy}
        focusableWhenDisabled
        onClick={onConfirm}
      >
        {busy ? t("settings.members.ending") : confirm}
      </Button>
      <SheetClose render={<Button type="button" variant="secondary" className="w-full" />}>
        {t("settings.members.cancel")}
      </SheetClose>
    </div>
  );
}
