import { Link } from "@tanstack/react-router";
import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, type Connection, useConnection } from "../../../components/connection";

export interface MenuPageSlot {
  Button: ComponentType<{ connection: Connection }>;
  hint: ReactNode;
}

function MenuStatus({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  if (bottle.onMenu) {
    return null;
  }
  return (
    <p className="mx-5 mt-5.5 rounded-field border border-line bg-surface px-3.5 py-2.5 text-center text-[13.5px] text-muted">
      {bottle.finished ? t("page.finished") : t("page.offMenu")}
    </p>
  );
}

export function OwnerTools({ bottle, menuPage }: { bottle: Bottle; menuPage: MenuPageSlot }) {
  const { t } = useTranslation("bottles");
  const connection = useConnection();
  const editLook = cn(buttonVariants({ variant: "secondary", size: "sm" }), "focus-visible:shadow-focus");
  return (
    <>
      <MenuStatus bottle={bottle} />
      <section
        aria-labelledby="private-note-heading"
        className="mx-5 mt-5.5 rounded-card border border-line bg-surface p-3.5"
      >
        <h2
          id="private-note-heading"
          className="mb-1.5 font-sc text-[11.5px] font-semibold uppercase tracking-[0.2em] text-muted"
        >
          {t("page.privateNote")}
        </h2>
        <p className="text-[14.5px] whitespace-pre-line">{bottle.privateNote ?? t("page.noPrivateNote")}</p>
        <p className="mt-1.5 text-[14.5px]">{t("page.stock", { count: bottle.stock })}</p>
      </section>
      <div className="mx-5 mt-3.5 grid grid-cols-2 gap-2.5">
        <menuPage.Button connection={connection} />
        {connection.offline ? (
          <ActionNeedingConnection describedBy={connection.describedBy} className={editLook}>
            <span aria-hidden="true">✎</span>
            {t("page.edit")}
          </ActionNeedingConnection>
        ) : (
          <Link to="/bottles/$bottleId/edit" params={{ bottleId: bottle.id }} className={editLook}>
            <span aria-hidden="true">✎</span>
            {t("page.edit")}
          </Link>
        )}
      </div>
      {connection.hint}
      {menuPage.hint}
    </>
  );
}
