export type PostgresEnvironment = Record<string, string>;

const npgsqlKeys: Record<string, string> = {
  host: "PGHOST",
  server: "PGHOST",
  port: "PGPORT",
  database: "PGDATABASE",
  username: "PGUSER",
  userid: "PGUSER",
  user: "PGUSER",
  password: "PGPASSWORD",
  sslmode: "PGSSLMODE",
  gssencryptionmode: "PGGSSENCMODE",
  channelbinding: "PGCHANNELBINDING",
};

const urlParameters: Record<string, string> = {
  sslmode: "PGSSLMODE",
  channel_binding: "PGCHANNELBINDING",
  gssencmode: "PGGSSENCMODE",
};

const lowerCasedValues = new Set(["PGSSLMODE", "PGGSSENCMODE", "PGCHANNELBINDING"]);

const libpqValue = (name: string, value: string): string =>
  lowerCasedValues.has(name) ? value.toLowerCase().replace(/^verify(ca|full)$/u, "verify-$1") : value;

const unsupported = (key: string): Error =>
  new Error(`The connection string has the setting "${key}", which the Postgres tools cannot take.`);

const npgsqlPairs = (connectionString: string): [string, string][] => {
  const pairs: [string, string][] = [];
  const pair = /\s*([^=;]+?)\s*=\s*(?:"((?:[^"]|"")*)"|'((?:[^']|'')*)'|([^;]*))\s*(?:;|$)/gy;
  for (let match = pair.exec(connectionString); match !== null && match[0] !== ""; match = pair.exec(connectionString)) {
    const [, key = "", doubleQuoted, singleQuoted, plain = ""] = match;
    const value = doubleQuoted?.replaceAll('""', '"') ?? singleQuoted?.replaceAll("''", "'") ?? plain.trim();
    pairs.push([key, value]);
  }
  return pairs;
};

const fromNpgsql = (connectionString: string): PostgresEnvironment =>
  Object.fromEntries(
    npgsqlPairs(connectionString).map(([key, value]) => {
      const name = npgsqlKeys[key.toLowerCase().replaceAll(" ", "")];
      if (name === undefined) {
        throw unsupported(key);
      }
      return [name, libpqValue(name, value)];
    }),
  );

const fromUrl = (connectionString: string): PostgresEnvironment => {
  const url = new URL(connectionString);
  const environment: PostgresEnvironment = { PGHOST: url.hostname };
  if (url.port !== "") {
    environment["PGPORT"] = url.port;
  }
  const database = decodeURIComponent(url.pathname.slice(1));
  if (database !== "") {
    environment["PGDATABASE"] = database;
  }
  if (url.username !== "") {
    environment["PGUSER"] = decodeURIComponent(url.username);
  }
  if (url.password !== "") {
    environment["PGPASSWORD"] = decodeURIComponent(url.password);
  }
  for (const [key, value] of url.searchParams) {
    const name = urlParameters[key];
    if (name === undefined) {
      throw unsupported(key);
    }
    environment[name] = value;
  }
  return environment;
};

export const postgresEnvironment = (connectionString: string): PostgresEnvironment =>
  /^postgres(?:ql)?:\/\//u.test(connectionString) ? fromUrl(connectionString) : fromNpgsql(connectionString);
