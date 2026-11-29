import { Client } from "pg";

const connectionString =
  process.env.E2E_DATABASE_URL ??
  `postgres://amberrow:amberrow@localhost:${process.env.POSTGRES_PORT ?? "5432"}/amberrow`;

export async function removeEveryOwner(): Promise<void> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query("TRUNCATE owners CASCADE");
  } finally {
    await client.end();
  }
}
