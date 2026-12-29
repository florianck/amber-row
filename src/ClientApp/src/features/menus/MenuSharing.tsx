import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { askAgain } from "../../state/freshness";
import { PrintedMenuDownloads } from "./lib/PrintedMenuDownloads";
import { QrCode } from "./lib/QrCode";
import { menuQueries } from "./menuQueries";

const option = "flex w-full items-center gap-3.5 p-3.5 text-left focus-visible:shadow-focus";

function OptionIcon({ children }: { children: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10.5 flex-none items-center justify-center rounded-xl bg-bg text-[19px] text-amber-hi"
    >
      {children}
    </span>
  );
}

function OptionText({ label, hint }: { label: string; hint: string }) {
  return (
    <span>
      <b className="block text-[15.5px] font-semibold">{label}</b>
      <span className="text-[12.5px] text-muted">{hint}</span>
    </span>
  );
}

function AsGuest({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("menus");
  const queryClient = useQueryClient();
  return (
    <Link
      to="/menu/$cabinetId"
      params={{ cabinetId }}
      search={{ preview: true }}
      onClick={() => {
        askAgain(queryClient, menuQueries.detail(cabinetId));
      }}
      className={option}
    >
      <OptionIcon>◉</OptionIcon>
      <OptionText label={t("sharing.asGuest")} hint={t("sharing.asGuestHint")} />
    </Link>
  );
}

export function MenuSharing({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("menus");
  const { data: menu } = useSuspenseQuery(menuQueries.detail(cabinetId));
  const { data: link } = useSuspenseQuery(menuQueries.link(cabinetId));
  const copy = useMutation({ mutationFn: () => navigator.clipboard.writeText(link.address) });
  return (
    <section aria-labelledby="menu-sharing-heading" className="pb-28">
      <p className="px-5 pb-1.5 text-[13px] text-muted">{t("sharing.intro", { cabinet: menu.cabinetName })}</p>
      <figure className="mx-5 mt-1.5 rounded-card bg-[#fbf6ee] p-5.5 text-center text-[#1c1712]">
        <p className="font-sc text-[11px] font-semibold uppercase tracking-[0.3em] text-[#7d531c]">
          {t("sharing.kicker")}
        </p>
        <h2 id="menu-sharing-heading" className="mt-1 mb-3 font-display text-[26px] font-bold">
          {menu.cabinetName}
        </h2>
        <QrCode qrCode={link.qrCode} label={t("sharing.qrCode", { cabinet: menu.cabinetName })} />
        <figcaption translate="no" className="mt-2.5 text-[11.5px] break-all text-[#5e564c]">
          {link.address}
        </figcaption>
      </figure>
      <ul className="mx-5 mt-2.5 overflow-hidden rounded-card border border-line bg-surface">
        <li className="border-line not-first:border-t">
          <AsGuest cabinetId={cabinetId} />
        </li>
        <li className="border-line not-first:border-t">
          <button
            type="button"
            className={option}
            onClick={() => {
              copy.mutate();
            }}
          >
            <OptionIcon>⧉</OptionIcon>
            <OptionText
              label={copy.isSuccess ? t("sharing.copied") : t("sharing.copyLink")}
              hint={copy.isError ? t("sharing.copyFailed") : t("sharing.copyLinkHint")}
            />
          </button>
        </li>
        <PrintedMenuDownloads cabinetId={cabinetId} menu={menu} />
      </ul>
    </section>
  );
}
