import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Menu } from "../../../apiClient/generated/data-contracts";
import { menusApi } from "../../../apiClient/apiClient";
import { downloadFile } from "../../../apiClient/files";
import { type Connection, useConnection } from "../../../components/connection";

function Download({
  label,
  hint,
  icon,
  download,
  connection,
}: {
  label: string;
  hint: string;
  icon: string;
  download: () => Promise<void>;
  connection: Connection;
}) {
  const { t } = useTranslation("menus");
  const printing = useMutation({ mutationFn: download });
  return (
    <button
      type="button"
      aria-busy={printing.isPending}
      aria-disabled={connection.offline}
      aria-describedby={connection.describedBy}
      className="flex w-full items-center gap-3.5 p-3.5 text-left focus-visible:shadow-focus aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      onClick={() => {
        if (!connection.offline) {
          printing.mutate();
        }
      }}
    >
      <span
        aria-hidden="true"
        className="flex size-10.5 flex-none items-center justify-center rounded-xl bg-bg text-[19px] text-amber-hi"
      >
        {icon}
      </span>
      <span>
        <b className="block text-[15.5px] font-semibold">{label}</b>
        <span className="text-[12.5px] text-muted">
          {printing.isPending ? t("printed.preparing") : printing.isError ? t("printed.failed") : hint}
        </span>
      </span>
    </button>
  );
}

export function PrintedMenuDownloads({ cabinetId, menu }: { cabinetId: string; menu: Menu }) {
  const { t } = useTranslation("menus");
  const connection = useConnection();
  const menuPages = menu.sections.reduce((count, section) => count + section.bottles.length, 0);
  return (
    <>
      <li className="border-line not-first:border-t">
        <Download
          icon="⎙"
          label={t("printed.wholeMenu")}
          hint={t("printed.wholeMenuHint", { count: menuPages })}
          download={() => downloadFile(menusApi.getPrintedMenu(cabinetId))}
          connection={connection}
        />
      </li>
      <li className="border-line not-first:border-t">
        <Download
          icon="❖"
          label={t("printed.coverPage")}
          hint={t("printed.coverPageHint")}
          download={() => downloadFile(menusApi.getCoverPage(cabinetId))}
          connection={connection}
        />
        {connection.hint}
      </li>
    </>
  );
}
