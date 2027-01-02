import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { Fragment, useId } from "react";
import { useTranslation } from "react-i18next";
import type { Bottle, ProvableField } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { ReadingSheetContent, Sheet, SheetTrigger } from "../../../components/sheet";
import { type ListedValue, listedValues } from "./listedValues";
import { ProofSource } from "./ProofSource";

declare module "@tanstack/react-router" {
  interface HistoryState {
    bottleSources?: boolean;
  }
}

function useSheetInHistory() {
  const { history } = useRouter();
  const navigate = useNavigate();
  const open = useRouterState({ select: (state) => state.location.state.bottleSources === true });
  const setOpen = (next: boolean) => {
    if (next) {
      void navigate({ to: ".", state: (state) => ({ ...state, bottleSources: true }), resetScroll: false });
    } else if (open) {
      history.back();
    }
  };
  return [open, setOpen] as const;
}

function Summary({ name, values }: { name: string; values: ListedValue[] }) {
  const { t } = useTranslation("bottles");
  const own = values.filter((entry) => entry.proof?.kind === "own-entry").length;
  const unproven = values.filter((entry) => entry.proof === undefined).length;
  const proven = values.length - own - unproven;
  const counts = [
    proven === 0 ? null : t("sources.proven", { count: proven }),
    own === 0 ? null : t("sources.ownEntries", { count: own }),
    unproven === 0 ? null : t("sources.unproven", { count: unproven }),
  ];
  return (
    <>
      <p data-slot="subject" className="text-text">
        {name}
      </p>
      <p>
        {counts
          .filter((count) => count !== null)
          .map((count, index, shown) => (
            <Fragment key={count}>
              <span className="whitespace-nowrap">{count}</span>
              {index === shown.length - 1 ? null : "\u00A0· "}
            </Fragment>
          ))}
      </p>
    </>
  );
}

const prose = new Set<ProvableField>(["description", "nose", "palate", "finish"]);
const proseLook = "text-[15px]/[1.5]";
const factLook = "text-[16.5px]/[1.4] font-semibold";

function ValueWithSource({ field, value, proof }: ListedValue) {
  const { t } = useTranslation("bottles");
  const label = t(`sources.fields.${field}`);
  const headingId = useId();
  return (
    <li aria-labelledby={headingId} className="border-line py-4 not-first:border-t">
      <h3 id={headingId} className="font-sc text-[12px] font-semibold uppercase tracking-[0.2em] text-amber">
        {label}
      </h3>
      <p className={cn("mt-0.5 [overflow-wrap:anywhere]", prose.has(field) ? proseLook : factLook)}>{value}</p>
      <ProofSource proof={proof} fieldLabel={label} />
    </li>
  );
}

export function BottleSources({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const [open, setOpen] = useSheetInHistory();
  // A Bottle kept on the device by an older release has no list of Proofs at all.
  const proofs = (bottle as Partial<Bottle>).proofs ?? [];
  if (proofs.length === 0) {
    return null;
  }
  const values = listedValues(bottle, proofs, t);
  return (
    <div className="mt-5 flex justify-center px-5">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          className={cn(
            buttonVariants({ variant: "link", size: "sm" }),
            "font-medium text-muted hover:text-amber-hi focus-visible:shadow-focus",
          )}
        >
          {t("sources.open")}
          <span aria-hidden="true" className="text-amber">
            ›
          </span>
        </SheetTrigger>
        <ReadingSheetContent
          title={t("sources.title")}
          closeLabel={t("sources.close")}
          description={<Summary name={bottle.name} values={values} />}
        >
          <ul>
            {values.map((entry) => (
              <ValueWithSource key={entry.field} {...entry} />
            ))}
          </ul>
        </ReadingSheetContent>
      </Sheet>
    </div>
  );
}
