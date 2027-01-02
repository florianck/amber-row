import { Client } from "pg";

const connectionString =
  process.env.E2E_DATABASE_URL ??
  `postgres://amberrow:amberrow@localhost:${process.env.POSTGRES_PORT ?? "5432"}/amberrow`;

async function run(sql: string, values: unknown[] = []): Promise<void> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(sql, values);
  } finally {
    await client.end();
  }
}

// The Allowance and the Budget run by the calendar month in Berlin, like the app's.
function berlinMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((found) => found.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-01`;
}

export async function useUpTheAllowanceOfEveryOwner(allowance: number): Promise<void> {
  await run(
    "INSERT INTO autofill_allowances (owner_id, month, used) SELECT id, $1::date, $2 FROM owners ON CONFLICT (owner_id, month) DO UPDATE SET used = $2",
    [berlinMonth(), allowance],
  );
}

const moreThanAnyBudget = 1_000_000;

export async function useUpTheBudget(): Promise<void> {
  await run(
    "INSERT INTO autofill_budgets (month, used) VALUES ($1::date, $2) ON CONFLICT (month) DO UPDATE SET used = $2",
    [berlinMonth(), moreThanAnyBudget],
  );
}

export async function resetTheBudget(): Promise<void> {
  await run("DELETE FROM autofill_budgets");
  await run("DELETE FROM lookup_budgets");
}

export async function removeEveryOwner(): Promise<void> {
  await run("TRUNCATE owners CASCADE");
}

export async function resetTheTastingCounters(): Promise<void> {
  await run("DELETE FROM tasting_allowances");
  await run("DELETE FROM tasting_budgets");
}

export async function useUpTheTastingAllowanceOfEveryOwner(allowance: number): Promise<void> {
  await run(
    "INSERT INTO tasting_allowances (owner_id, month, used) SELECT id, $1::date, $2 FROM owners ON CONFLICT (owner_id, month) DO UPDATE SET used = $2",
    [berlinMonth(), allowance],
  );
}

export async function useUpTheTastingBudget(): Promise<void> {
  await run(
    "INSERT INTO tasting_budgets (month, used) VALUES ($1::date, $2) ON CONFLICT (month) DO UPDATE SET used = $2",
    [berlinMonth(), moreThanAnyBudget],
  );
}

export interface SeededProof {
  field: string;
  kind: "Label" | "Web" | "OwnEntry";
  quote?: string;
  url?: string;
}

export async function seedProofs(bottleId: string, proofs: SeededProof[]): Promise<void> {
  for (const [number, { field, kind, quote, url }] of proofs.entries()) {
    await run(
      "INSERT INTO bottle_proofs (bottle_id, field, number, kind, quote, url, read_on) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [bottleId, field, number, kind, quote ?? null, url ?? null, kind === "Web" ? "2027-01-01" : null],
    );
  }
}
