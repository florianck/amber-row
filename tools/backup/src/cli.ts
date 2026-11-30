import { parseArgs } from "node:util";
import { downloadBackup, dump, restore, rowCounts } from "./backup.ts";
import { databaseFromEnvironment } from "./postgresTools.ts";

const usage =
  "usage: DATABASE_CONNECTION_STRING=... npm run backup --" +
  " dump --output <file.dump.age>  (with BACKUP_AGE_RECIPIENT)" +
  " | restore (--input <file.dump.age> | --run <workflow run id>) --identity <age key file>" +
  " | row-counts";

const required = (value: string | undefined, name: string): string => {
  if (value === undefined || value === "") {
    throw new Error(`${usage}\nmissing ${name}`);
  }
  return value;
};

const [command, ...args] = process.argv.slice(2);

switch (command) {
  case "dump": {
    const { values } = parseArgs({ args, options: { output: { type: "string" } } });
    await dump(
      databaseFromEnvironment(),
      required(process.env["BACKUP_AGE_RECIPIENT"], "BACKUP_AGE_RECIPIENT"),
      required(values.output, "--output"),
    );
    break;
  }
  case "restore": {
    const { values } = parseArgs({ args, options: { input: { type: "string" }, run: { type: "string" }, identity: { type: "string" } } });
    const database = databaseFromEnvironment();
    const identity = required(values.identity, "--identity");
    const input =
      values.run === undefined
        ? required(values.input, "--input or --run")
        : await downloadBackup(process.env["GITHUB_REPOSITORY"] ?? "florianck/amber-row", values.run);
    await restore(database, input, identity);
    process.stdout.write(await rowCounts(database));
    break;
  }
  case "row-counts":
    process.stdout.write(await rowCounts(databaseFromEnvironment()));
    break;
  default:
    throw new Error(usage);
}
