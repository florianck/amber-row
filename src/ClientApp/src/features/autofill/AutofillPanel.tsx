import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { AutofillAllowance } from "../../apiClient/generated/data-contracts";
import { Button } from "../../components/button";
import { useConnection } from "../../components/connection";
import { retryAutofill, useAutofill } from "./autofill";
import type { AutofillFlow } from "./autofillFlow";
import { autofillQueries } from "./autofillQueries";
import { monthsOf } from "./lib/months";

const fewLeft = 3;

const usedUp = new Set<AutofillFlow["status"]>(["allowanceUsedUp", "budgetUsedUp"]);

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
      return <Lines title={t("panel.reading")} hint={t("panel.uploading")} />;
    }
    case "reading": {
      return <Lines title={t("panel.reading")} hint={t("panel.keepTyping")} />;
    }
    case "suggested": {
      return <Lines title={t("panel.suggested")} hint={t("panel.checkMarked")} />;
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

export function AutofillPanel() {
  const { t } = useTranslation("autofill");
  const flow = useAutofill();
  const { data: allowance } = useQuery(autofillQueries.allowance());
  if (flow.status === "idle") {
    return null;
  }
  const busy = flow.status === "uploading" || flow.status === "reading";
  return (
    <section
      aria-label={t("panel.label")}
      aria-busy={busy}
      className="mx-5 mt-3 flex items-center gap-2.5 rounded-field border border-amber/45 bg-surface px-3 py-2.5 text-[13.5px]"
    >
      <span
        aria-hidden="true"
        data-busy={busy}
        className="flex size-7 flex-none items-center justify-center rounded-full bg-amber font-bold text-on-amber data-[busy=true]:animate-pulse"
      >
        ✦
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <output>
          <Message flow={flow} allowance={allowance} />
        </output>
        {usedUp.has(flow.status) ? null : <Remaining allowance={allowance} />}
      </div>
      {flow.status === "failed" ? <Retry /> : null}
    </section>
  );
}
