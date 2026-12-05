import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { AutofillAllowance, SuggestedFields } from "../../apiClient/generated/data-contracts";
import { Button } from "../../components/button";
import { useConnection } from "../../components/connection";
import { isReading, retryAutofill, useAutofill } from "./autofill";
import type { AutofillFlow } from "./autofillFlow";
import { autofillQueries } from "./autofillQueries";
import { monthsOf } from "./lib/months";

const fewLeft = 3;

const usedUp = new Set<AutofillFlow["status"]>(["allowanceUsedUp", "budgetUsedUp"]);

const stages = ["panel.stages.label", "panel.stages.origin", "panel.stages.notes"] as const;

const recognisedIn = (fields: SuggestedFields) => Object.values(fields).filter((field) => field !== null).length;

function Remaining({ allowance }: { allowance: AutofillAllowance | undefined }) {
  const { t } = useTranslation("autofill");
  if (allowance === undefined) {
    return null;
  }
  return (
    <p data-few={allowance.remaining <= fewLeft} className="text-xs text-muted data-[few=true]:text-warning">
      {t("panel.remaining", {
        remaining: allowance.remaining,
        total: allowance.total,
        month: monthsOf(allowance.month).month,
      })}
    </p>
  );
}

function Stages() {
  const { t } = useTranslation("autofill");
  return (
    <>
      <small aria-hidden="true" style={{ "--autofill-stage-length": "3.2s" }} className="grid text-xs text-muted">
        {stages.map((stage, index) => (
          <span
            key={stage}
            style={{ "--autofill-stage": index }}
            className="opacity-0 [grid-area:1/1] motion-safe:autofill-stage-timing motion-reduce:first:opacity-100"
          >
            {t(stage)}
          </span>
        ))}
        <span
          style={{ "--autofill-stage": stages.length }}
          className="opacity-0 [grid-area:1/1] motion-safe:autofill-last-stage-timing"
        >
          {t("panel.stages.almostDone")}
        </span>
      </small>
      <small className="sr-only">{t("panel.locked")}</small>
    </>
  );
}

function Message({
  flow,
  allowance,
}: {
  flow: Exclude<AutofillFlow, { status: "idle" }>;
  allowance: AutofillAllowance | undefined;
}) {
  const { t } = useTranslation("autofill");
  switch (flow.status) {
    case "uploading": {
      return <Busy hint={<small className="block text-xs text-muted">{t("panel.uploading")}</small>} />;
    }
    case "reading": {
      return <Busy hint={<Stages />} />;
    }
    case "suggested": {
      return <Lines title={t("panel.suggested")} hint={t("panel.recognised", { count: recognisedIn(flow.fields) })} />;
    }
    case "notRecognised": {
      return <Lines title={t("panel.notRecognised")} hint={t("panel.notRecognisedHint")} />;
    }
    case "failed": {
      return <Lines title={t("panel.failed")} hint={t("panel.failedHint")} />;
    }
    case "allowanceUsedUp": {
      return allowance === undefined ? null : <Lines title={t("panel.allowanceUsedUp", monthsOf(allowance.month))} />;
    }
    case "budgetUsedUp": {
      return allowance === undefined ? null : <Lines title={t("panel.budgetUsedUp", monthsOf(allowance.month))} />;
    }
  }
}

function Busy({ hint }: { hint: ReactNode }) {
  const { t } = useTranslation("autofill");
  return (
    <>
      <span className="block font-medium autofill-sheen-text motion-safe:animate-autofill-sheen">
        {t("panel.reading")}
      </span>
      {hint}
    </>
  );
}

function Retry() {
  const { t } = useTranslation("autofill");
  const connection = useConnection();
  return (
    <div className="flex flex-col items-end">
      <Button
        variant="ghost"
        size="sm"
        disabled={connection.offline}
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
        onClick={retryAutofill}
      >
        {t("panel.retry")}
      </Button>
      {connection.hint}
    </div>
  );
}

function Lines({ title, hint }: { title: string; hint?: string }) {
  return (
    <>
      <span className="block">{title}</span>
      {hint === undefined ? null : <small className="block text-xs text-muted">{hint}</small>}
    </>
  );
}

function Glyph({ busy, filled }: { busy: boolean; filled: boolean }) {
  return (
    <span aria-hidden="true" className="relative flex size-7 flex-none items-center justify-center">
      {busy ? (
        <span className="absolute -inset-1 rounded-full bg-amber/55 blur-md motion-safe:animate-autofill-breathe" />
      ) : null}
      {filled ? (
        <span className="absolute inset-0 rounded-full border border-amber-hi opacity-0 motion-safe:animate-autofill-bloom" />
      ) : null}
      <span className="relative flex size-7 items-center justify-center rounded-full bg-linear-to-br from-amber-hi to-amber font-bold text-on-amber">
        ✦
      </span>
    </span>
  );
}

export function AutofillPanel() {
  const { t } = useTranslation("autofill");
  const flow = useAutofill();
  const { data: allowance } = useQuery(autofillQueries.allowance());
  if (flow.status === "idle") {
    return null;
  }
  const busy = isReading(flow);
  return (
    <div className="relative isolate mx-5 mt-3">
      {busy ? (
        <span
          aria-hidden="true"
          className="absolute -inset-0.5 -z-10 overflow-hidden rounded-[calc(var(--radius-field)+2px)] opacity-60 blur-[10px]"
        >
          <span className="absolute top-1/2 left-1/2 aspect-square w-[160%] -translate-1/2 autofill-orbit-gradient motion-safe:animate-autofill-orbit" />
        </span>
      ) : null}
      <section
        aria-label={t("panel.label")}
        aria-busy={busy}
        data-busy={busy}
        data-filled={flow.status === "suggested"}
        className="relative isolate overflow-hidden rounded-field bg-amber/45 p-px text-[13.5px] data-[busy=true]:bg-amber/15 data-[busy=true]:p-[1.5px] data-[filled=true]:motion-safe:animate-autofill-settle"
      >
        {busy ? (
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -z-10 aspect-square w-[160%] -translate-1/2 autofill-orbit-gradient motion-safe:animate-autofill-orbit"
          />
        ) : null}
        <div className="flex items-center gap-2.5 rounded-[calc(var(--radius-field)-1.5px)] bg-surface px-3 py-2.5">
          <Glyph busy={busy} filled={flow.status === "suggested"} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <output>
              <Message flow={flow} allowance={allowance} />
            </output>
            {usedUp.has(flow.status) ? null : <Remaining allowance={allowance} />}
          </div>
          {flow.status === "failed" ? <Retry /> : null}
        </div>
      </section>
    </div>
  );
}
