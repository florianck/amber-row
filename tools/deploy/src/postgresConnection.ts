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
