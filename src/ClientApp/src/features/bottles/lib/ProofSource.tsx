import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { BottleProof, ProofEvidence } from "../../../apiClient/generated/data-contracts";
import { formatDate } from "../../../i18n/days";
import { webAddress } from "./webAddress";

const quiet = "text-[13px] text-muted";

function Mark({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="mr-1.5 inline-block w-3.5 text-center text-brass">
      {children}
    </span>
  );
}

interface WebSourceProps {
  evidence: ProofEvidence;
  url: string;
  readOn: string | null;
  fieldLabel: string;
}

function WebSource({ evidence, url, readOn, fieldLabel }: WebSourceProps) {
  const { t } = useTranslation("bottles");
  const quoteId = useId();
  const { host, link } = webAddress(url, evidence.quote);
  const shownHost = host ?? t("sources.unknownAddress");
  return (
    <div className="group relative mt-2 min-h-11 rounded-field border border-line bg-bg/60 px-3 py-2.5 [overflow-wrap:anywhere] has-focus-visible:shadow-focus has-[a]:hover:border-brass has-[a]:active:bg-raised">
      <blockquote
        id={quoteId}
        className="border-l-2 border-brass pl-2.5 font-classic text-[17px]/[1.35] font-medium text-[#ebe1d1] italic"
      >
        „{evidence.quote}“
      </blockquote>
      <p className={`mt-2 flex items-baseline justify-between gap-3 ${quiet}`}>
        <span>
          {link === null ? (
            shownHost
          ) : (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("sources.link", { field: fieldLabel, host: shownHost })}
              aria-describedby={quoteId}
              className="font-semibold text-amber-hi underline decoration-brass underline-offset-3 outline-none after:absolute after:inset-0 after:rounded-field"
            >
              {shownHost}
            </a>
          )}
          {readOn === null ? null : (
            <>
              {"\u00A0· "}
              <span className="whitespace-nowrap">{formatDate(readOn)}</span>
            </>
          )}
        </span>
        {link === null ? null : (
          <span aria-hidden="true" className="text-[15px] text-amber">
            ↗
          </span>
        )}
      </p>
    </div>
  );
}

interface ProofSourceProps {
  proof: BottleProof | undefined;
  fieldLabel: string;
}

export function ProofSource({ proof, fieldLabel }: ProofSourceProps) {
  const { t } = useTranslation("bottles");
  if (proof === undefined) {
    return (
      <p className={`mt-1.5 ${quiet}`}>
        <Mark>○</Mark>
        {t("sources.noProof")}
      </p>
    );
  }
  if (proof.kind === "own-entry") {
    return (
      <p className={`mt-1.5 ${quiet}`}>
        <Mark>✎</Mark>
        {t("sources.ownEntry")}
      </p>
    );
  }
  if (proof.kind === "label") {
    const quote = proof.evidence[0]?.quote;
    return (
      <p className={`mt-1.5 ${quiet} [overflow-wrap:anywhere]`}>
        <Mark>▣</Mark>
        {t("sources.fromLabel")}
        {quote === undefined ? null : (
          <>
            {" · "}
            <span className="text-text">„{quote}“</span>
          </>
        )}
      </p>
    );
  }
  return proof.evidence.map((evidence) => (
    <WebSource
      key={`${evidence.url ?? ""} ${evidence.quote}`}
      evidence={evidence}
      url={evidence.url ?? ""}
      readOn={proof.readOn}
      fieldLabel={fieldLabel}
    />
  ));
}
