const npgsqlKeywords: Record<string, string> = { sslmode: "SSL Mode", channel_binding: "Channel Binding" };

const capitalised = (value: string): string =>
  value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");

const quoted = (value: string): string => (/[;="'\s]/u.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

export const npgsqlConnectionString = (uri: string): string => {
  const url = new URL(uri);
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error(`Not a PostgreSQL connection URI: ${url.protocol}`);
  }
  const options = [...url.searchParams].map(([name, value]) => {
    const keyword = npgsqlKeywords[name];
    if (keyword === undefined) {
      throw new Error(`The connection URI option ${name} has no Npgsql keyword here.`);
    }
    return `${keyword}=${capitalised(value)}`;
  });
  return [
    `Host=${url.hostname}`,
    ...(url.port === "" ? [] : [`Port=${url.port}`]),
    `Database=${quoted(decodeURIComponent(url.pathname.slice(1)))}`,
    `Username=${quoted(decodeURIComponent(url.username))}`,
    ...(url.password === "" ? [] : [`Password=${quoted(decodeURIComponent(url.password))}`]),
    ...options,
  ].join(";");
};

const passwordKeywords = new Set(["password", "psw", "pwd"]);

const keywordValuePairs = (connectionString: string): string[] => {
  const pairs: string[] = [];
  let current = "";
  let quote: string | undefined;
  for (let index = 0; index < connectionString.length; index++) {
    const character = connectionString.charAt(index);
    if (quote !== undefined && character === quote && connectionString.charAt(index + 1) === quote) {
      current += character + character;
      index++;
    } else if (quote !== undefined && character === quote) {
      quote = undefined;
      current += character;
    } else if (quote === undefined && (character === '"' || character === "'") && current.trimEnd().endsWith("=")) {
      quote = character;
      current += character;
    } else if (quote === undefined && character === ";") {
      pairs.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  return [...pairs, current].filter((pair) => pair.trim() !== "");
};

const unquoted = (value: string): string => {
  const trimmed = value.trim();
  const quote = trimmed.charAt(0);
  return (quote === '"' || quote === "'") && trimmed.endsWith(quote) && trimmed.length >= 2
    ? trimmed.slice(1, -1).replaceAll(quote + quote, quote)
    : trimmed;
};

export const withoutPassword = (connectionString: string): { connectionString: string; password: string | undefined } => {
  const pairs = keywordValuePairs(connectionString);
  const isPassword = (pair: string): boolean => passwordKeywords.has(pair.slice(0, pair.indexOf("=")).trim().toLowerCase());
  const passwordPair = pairs.find(isPassword);
  return {
    connectionString: pairs.filter((pair) => !isPassword(pair)).join(";"),
    password: passwordPair === undefined ? undefined : unquoted(passwordPair.slice(passwordPair.indexOf("=") + 1)),
  };
};
