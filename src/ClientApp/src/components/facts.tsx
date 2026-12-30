export interface Fact {
  key: string;
  value: string;
  label: string;
}

export function FactList({ facts }: { facts: readonly Fact[] }) {
  return facts.length === 0 ? null : (
    <dl className="mt-4.5 grid auto-cols-auto grid-flow-col border-y border-line">
      {facts.map((fact) => (
        <div
          key={fact.key}
          className="flex flex-col-reverse px-1 py-2.75 [overflow-wrap:anywhere] not-first:border-l not-first:border-line"
        >
          <dt className="font-sc text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{fact.label}</dt>
          <dd className="text-base font-semibold text-amber-hi">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
